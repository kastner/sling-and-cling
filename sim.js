// Physics, terrain, spawning and economy. No rendering in here.
//
// The hill is self-similar: at distance z the typical thing is L(z) meters across, and L grows
// steadily with distance. Terrain, speeds and gravity are all tuned in units of L ("steps"), so
// rolling over cookies and rolling over castles feel alike. If the ball does not grow as fast
// as the world does, the ground gets too rough for it and the run ends.
//
// What makes it harder with distance is the square-cube law: weight grows with volume but goo
// only grips an area, so big things need better goo, and big hills need a denser ball.
import { ITEMS, POST } from './items.js';
import { TRICKS } from './tricks.js';

const L0 = 0.1, GROWTH = 200, G = 40, SLOPE = 0.16, CELL = 3, FEATURE = 42, SQUARE_CUBE = .38;
export const TRACK = 7;                    // half the track width, in steps
export const ZONE_LENGTH = 264;            // in steps
export const ZONES = [
  { name: 'Picnic Peak', surface: 'cloth', pools: ['jam', 'honey', 'soda', 'ink'] },
  { name: 'Gnome Garden', surface: 'grass', pools: ['mud', 'spores', 'water', 'ink'] },
  { name: 'Main Street', surface: 'street', pools: ['paint', 'water', 'soda', 'ink'] },
  { name: 'Moo Meadows', surface: 'field', pools: ['mud', 'honey', 'spores', 'ink'] },
  { name: 'Big City', surface: 'city', pools: ['paint', 'slime', 'soda', 'ink'] },
  { name: 'Legend Sea', surface: 'sea', pools: ['water', 'slime', 'spores', 'ink'] },
  { name: 'Way Up There', surface: 'space', pools: ['stardust', 'slime', 'stardust', 'ink'] },
];
export const END = ZONES.length * ZONE_LENGTH;
export const JUMP = 14;                    // the last ramp, past the finish line, in steps
const PIPE = 4;                            // the banks curve up like a halfpipe of this radius...
export const LIP = TRACK + 2.4;            // ...and end here

// drag slows, boost pushes, goo multiplies stickiness for a few seconds, queasy bends the view, rinse cleans
// the lens, ink turns the world into a pen drawing for that many seconds.
export const POOLS = {
  jam:      { name: 'Jam! Extra sticky', color: 0x9b145a, drag: .5, goo: 2.5 },
  honey:    { name: 'Honey! Extra sticky', color: 0xf5a50c, drag: .8, goo: 4 },
  mud:      { name: 'Mud! Slow going', color: 0x6b4226, drag: 1.1, goo: 1.5 },
  water:    { name: 'Splash! Water slide', color: 0x35b6f2, boost: 9, rinse: true },
  paint:    { name: 'Paint! Slippery', color: 0xff4fa3, boost: 5 },
  soda:     { name: 'Soda! Fizzy', color: 0x8f3fe0, boost: 12, queasy: .6 },
  spores:   { name: 'Funky spores', color: 0x9adf3c, queasy: 1 },
  slime:    { name: 'Slime! Oh no', color: 0x3ddc6b, drag: .3, goo: 2, queasy: .8 },
  stardust: { name: 'Stardust!', color: 0xffe066, boost: 16 },
  ink:      { name: 'Ink! Old movie', color: 0x17141f, boost: 4, ink: 7 },
};

export const UPGRADES = {
  sling: { name: 'Slingshot', cost: 5, tiers: ['Hair tie', 'Rubber band', 'Bungee cord', 'Inner tube', 'Trampoline', 'Suspension cable', 'Rainbow'] },
  goo:   { name: 'Goo', cost: 5, tiers: ['Spit', 'Jam', 'Bubblegum', 'Pine sap', 'Hot tar', 'Superglue', 'Gecko magic'] },
  core:  { name: 'Core', cost: 6, tiers: ['Yarn', 'Rubber', 'Clay', 'Granite', 'Iron', 'Lead', 'Star stuff'] },
  coins: { name: 'Income', cost: 7, tiers: ['Lemonade stand', 'Paper route', 'Yard sale', 'Food truck', 'Boutique', 'Casino', 'Royal mint'] },
};
export const MAX_LEVEL = 28;
export const tier = level => Math.min(6, Math.floor(level / 4));
export const upgradeCost = (key, level) => Math.round(UPGRADES[key].cost * 1.5 ** level);
export const income = level => 1 + .25 * level;
export const worth = thing => .25 + 5 * thing.r; // coins for rolling something up, before income
export const BIG_AIR = .5;                 // seconds off the ground before it counts
// Big airs, full grinds, hops and new two-swipe tricks close together are a combo. Each one adds 1 to what the next pays, everything
// rolled up in between adds a little more, and also holds the combo open a little longer.
export const COMBO = 2.5;                  // seconds on the ground before it is lost
export const TOP_COMBO = 10;               // as high as it goes
const GRAB = .05, GRAB_TIME = .12;
const airPay = (hang, L) => hang * (2 + 45 * L); // coins grow with hang time, and with the hill like everything else
export const payout = (run, times) => Math.round((run.distance + run.haul + run.air.coins + run.grinds.coins + run.tricks.coins) * times);

export const scaleAt = z => L0 + Math.max(0, z) / GROWTH;
export const stepsAt = z => z < 0 ? z / L0 : GROWTH * Math.log(scaleAt(z) / L0);
export const zAt = s => s < 0 ? s * L0 : L0 * GROWTH * (Math.exp(s / GROWTH) - 1);
export const zoneAt = z => Math.max(0, Math.min(ZONES.length - 1, Math.floor(stepsAt(z) / ZONE_LENGTH)));

let hill = 0;                              // each hill bends its own way and has its own landmarks
const noise = n => { const v = Math.sin(n * 127.1 + 64.3) * 43758.5453; return v - Math.floor(v); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// One landmark every FEATURE steps: a pool, a ramp or a rubber band gate.
function makeFeature(i) {
  const hash = n => noise(n + hill * 97);
  if (i < 1 || (i + 2) * FEATURE > END) return null; // the home stretch is kept clear
  const pick = hash(i), s = (i + .3 + .3 * hash(i + .1)) * FEATURE;
  const pools = ZONES[Math.floor(s / ZONE_LENGTH)].pools;
  if (pick < .42) return { kind: 'pool', type: pools[Math.floor(hash(i + .2) * pools.length)], s, x: (hash(i + .3) - .5) * 7, r: 2.4 + 1.6 * hash(i + .4) };
  if (pick < .8) return { kind: 'ramp', s: Math.round(s) + .02, x: Math.floor(hash(i + .3) * 4) - 1.5, r: 3.5, tall: hash(i + .2) < .5 ? 1.8 : 3.4 }; // a kicker or a quarter pipe, its edges on the grid the ground is drawn with
  return { kind: 'band', s, x: (hash(i + .3) - .5) * 5, r: 2.6 };
}
let features;
export const featureAt = i => features[i];
export const featureIndex = s => Math.floor(s / FEATURE);
export const RAMP_LENGTH = 8;

export const centerAt = s => clamp(s / 60, 0, 1) * (7 * Math.sin(s * .037 + hill * 2) + 3 * Math.sin(s * .083 + 1 + hill * 3));

// Rails to grind. Some lie along the lip, on the outside wall of a bend, because the track then swings that
// wall into view and carries the ball toward it. The rest stand on the track. Nothing leads up to them: the
// goo takes hold when the ball comes at one from a shallow angle, or lands on it.
export const RAIL = .26;                   // how thick a rail is, in steps
const STEEP = Math.tan(20 * Math.PI / 180); // come at one more sideways than this and the ball jumps, or bumps over
const PACE = 6;                            // a grind never goes slower than this, in steps a second
const GRIND_PAY = .6;                      // coins for each step ground, times L
export const CALM = .4;                    // tipping less than this is the green part of the arc
const TIP = .6;                            // how far to the side a ball about to fall hangs, in steps
const bend = s => centerAt(s + 4) - 2 * centerAt(s) + centerAt(s - 4);
function findRails() {
  const hash = n => noise(n + hill * 97), last = END - 164, found = [];
  for (let s = 60, free = 0; s < last - 70; s++) {
    const b = Math.abs(bend(s)), side = -Math.sign(bend(s)), length = 44 + 26 * hash(s + .5);
    if (s < free || b < .2 || b < Math.abs(bend(s - 1)) || b <= Math.abs(bend(s + 1))) continue;
    found.push({ s, length, side, x: side * LIP });
    free = s + length + 6;
  }
  found.push({ s: 20, length: 34, side: 0, x: clamp(-centerAt(24), -4, 4) }); // the first one is where a straight shot goes
  for (let i = 1, free = 60; i * FEATURE < last - 96; i++) for (let k = 0; k < 9; k++) {
    const f = features[i], jump = !k && f?.kind === 'ramp';  // best of all is one to land on after a ramp
    const s = jump ? f.s + RAMP_LENGTH + 9 : (i + hash(i + k / 9 + .5)) * FEATURE, x = jump ? f.x : (hash(i + k / 9 + .6) - .5) * 10, room = jump ? (features[i + 1] || features[i + 2])?.s - s - 6 : 99, length = Math.min(room, 36 + 26 * hash(i + k / 9 + .7));
    if (s < free || length < 20 || features.some(f => f && s < f.s + 11 && s + length > f.s - 5 && Math.abs(x - f.x) < f.r * 1.2 + 1)) continue;
    found.push({ s, length, side: 0, x });
    free = s + length + 8;
    break;
  }
  return found;
}
export let rails;
export function setHill(n) {
  hill = n; features = Array.from({ length: END / FEATURE }, (_, i) => makeFeature(i));
  features = features.map((f, i) => f?.kind === 'pool' && features[i - 1]?.kind === 'ramp' ? null : f); // room for a rail to land on
  rails = findRails();
}
setHill(0);

// How high the bank is, in steps, this far from the center line.
export const bank = x => { const wall = clamp(Math.abs(x), TRACK - 1, LIP) - TRACK + 1; return PIPE - Math.sqrt(PIPE * PIPE - wall * wall); };
// Ground height in steps, before the overall slope. x is steps from the track's center line.
function relief(s, x) {
  const f = featureAt(featureIndex(s));
  let h = clamp(s / 130, 0, 1) * (.42 + s / 2400) * (1.3 * Math.sin(s * .105) + .6 * Math.sin(s * .19 + 2)) + bank(x);
  if (f?.kind === 'ramp' && s > f.s && s < f.s + RAMP_LENGTH)
    h += f.tall * ((s - f.s) / RAMP_LENGTH) ** 2 * clamp(f.r - Math.abs(x - f.x), 0, 1);
  if (s > END) h += s < END + JUMP ? 4 * ((s - END) / JUMP) ** 2 : -60; // then the hill drops away
  return h;
}
export function groundAt(x, z) {
  const L = scaleAt(z), s = stepsAt(z);
  return -SLOPE * z + L * relief(s, x / L - centerAt(s));
}
// Track coordinates (steps along, steps across) to world x and z.
export const place = (s, x) => { const z = zAt(s); return [(x + centerAt(s)) * scaleAt(z), z]; };

const heaviness = L => (L / L0) ** SQUARE_CUBE;
const volumeOf = (r, foot = 1) => 4.19 * r ** 3 * foot * foot;
// The first few levels count for more, so the early runs get longer fast. It evens out by the last level.
const early = level => level + 3 * (1 - .6 ** level - level / MAX_LEVEL);
export const goo = level => .13 * 1.165 ** early(level);
export const density = level => 1.13 ** early(level);
export const startRadius = level => L0 * (.68 + .017 * early(level));
export const slingSpeed = level => 16 + 2.1 * early(level);

export function createRun(levels, random = Math.random) {
  const r = startRadius(levels.core), D = density(levels.core), v0 = groundAt(0, 0);
  const ball = { x: 0, y: v0 + r, z: 0, vx: 0, vy: 0, vz: 0, r, volume: volumeOf(r), stuff: volumeOf(r), grounded: true };
  const run = { ball, items: new Map(), loose: [], events: [], distance: 0, picked: 0, haul: 0, hang: 0, air: { count: 0, coins: 0, longest: 0, best: 0, chain: 0, grabs: 0, left: 0 }, grind: null, grinds: { count: 0, coins: 0 }, tricks: { count: 0, coins: 0, last: '', done: {}, at: 0, sticky: 0 }, biggest: null, over: null, queasy: 0, ink: 0, sticky: 0, pool: null, bumped: null };
  let stall = 0, clock = 0, lastBand = -1, spent = null;

  // Things that suit a world of scale L, chosen by size as a share of L.
  function choose(L) {
    const roll = random(), [lo, hi] = roll < .58 ? [.15, .4] : roll < .88 ? [.4, .8] : roll < .975 ? [.8, 1.4] : [1.4, 2.4];
    const fits = ITEMS.filter(i => i.r > lo * L && i.r < hi * L);
    return fits.length ? fits[Math.floor(random() * fits.length)] : null;
  }
  function spawn(cell, item, s, x, lift = 0) {
    if (!item) return;
    const [wx, wz] = place(s, x), size = item.r * (.85 + .3 * random()), reach = size * item.foot, L = scaleAt(wz), f = featureAt(featureIndex(s));
    if (f?.kind === 'ramp' && item.r > .4 * L && s > f.s - 8 && s - reach / L < f.s + RAMP_LENGTH + 1 && Math.abs(x - f.x) < f.r + reach / L) return; // nor blocks a ramp
    if (!lift && rails.some(l => s > l.s - 4 && s < l.s + l.length + 2 && Math.abs(x - l.x) < reach / L + (item.r > .5 * L ? 1.9 : .4))) return; // nothing big leans on a rail, and nothing is buried in one
    if (cell.some(o => Math.hypot(o.x - wx, o.z - wz) < o.reach + reach)) return;
    const o = thing(item, size, wx, wz, random() * 6.28);
    o.y += lift * L; cell.push(o);
  }
  const thing = (item, r, x, z, yaw) => ({ item, r, x, y: groundAt(x, z), z, yaw, reach: r * item.foot, volume: volumeOf(r, item.foot), wobble: 0 });
  function fillCell(i) {
    const s = i * CELL, L = scaleAt(zAt(s)), across = () => (random() * 2 - 1) * TRACK, cell = [], f = featureAt(featureIndex(s));
    if (f?.kind === 'band' && Math.floor(f.s / CELL) === i) { // the posts are things like any other, with a band between them
      const [a, b] = [-1, 1].map(side => { const [x, z] = place(f.s, f.x + side * (f.r + .4)); return thing(POST, POST.r * scaleAt(z), x, z, 0); });
      a.tied = b; cell.push(a, b);
    }
    if (s > 6 && s < END - 8) {
      if (random() < .4) {                 // a tidy row of the same small thing
        const small = ITEMS.filter(o => o.r > .15 * L && o.r < .38 * L), item = small[Math.floor(random() * small.length)];
        const x = across() * .8, lean = random() - .5, side = Math.sign(x);
        if (random() < .35) for (let k = 0; k < 5; k++) spawn(cell, item, s + k * 1.6, side * (TRACK + 1.7 * Math.sin(k / 4 * Math.PI))); // up a bank and down again
        else for (let k = 0; k < 5; k++) spawn(cell, item, s + k * .9, x + k * lean);
      }
      for (let k = 0; k < 2; k++) spawn(cell, choose(L), s + random() * CELL, across());
    }
    for (const l of rails) if (s > l.s && s < l.s + l.length - 1) { // small things to roll up all along a rail, or the hill would outgrow the ball
      const small = ITEMS.filter(o => o.r > .18 * L && o.r < .36 * L && o.dens <= 1), item = small[Math.floor(noise(l.s) * small.length)];
      for (let k = 0; k < 2; k++) spawn(cell, item, s + k * CELL / 2, l.x, l.side ? RAIL : 2 * RAIL);
    }
    if (s < END && random() < .45) {                  // scenery beyond the banks, from the next areas along
      const big = ITEMS.filter(o => o.r > 1.4 * L && o.r < 6 * L), item = big[Math.floor(random() * big.length)];
      if (item) spawn(cell, item, s, (random() < .5 ? -1 : 1) * (TRACK + 5 + item.r / L + random() * 8));
    }
    return cell;
  }
  function stock() {
    const at = Math.floor(stepsAt(ball.z) / CELL);
    for (let i = at - 6; i < at + 24; i++) if (!run.items.has(i)) run.items.set(i, fillCell(i));
    for (const i of run.items.keys()) if (i < at - 6) run.items.delete(i);
  }

  run.nextAir = () => Math.min(TOP_COMBO, 1 + run.air.chain + run.air.grabs * GRAB); // what the next big air is multiplied by
  function landed(L) {
    if (run.hang > BIG_AIR) {
      const { air, hang } = run, times = run.nextAir(), coins = airPay(hang, L) * times;
      air.count++; air.coins += coins; air.chain++; air.left = COMBO;
      air.longest = Math.max(air.longest, hang); air.best = Math.max(air.best, times);
      emit('bigair', { hang, coins, times });
    }
    run.hang = 0; run.tricks.last = '';
  }
  function lose() { run.air.chain = run.air.grabs = run.air.left = 0; run.tricks.done = {}; run.tricks.last = ''; }
  // Past the sling, in the air for a little longer, and a blink after the last trick.
  run.canTrick = () => {
    const { grind } = run, L = scaleAt(ball.z);
    const up = grind ? grind.up : (ball.y - ball.r - groundAt(ball.x, ball.z)) / L, rise = grind ? grind.rise : (ball.vy + SLOPE * ball.vz) / L;
    return !ball.grounded && ball.z > 0 && clock > run.tricks.at + .08 && rise + Math.sqrt(Math.max(0, rise * rise + 2 * G * up)) > (grind ? .1 : .2) * G;
  };
  // A swipe in the air. It pays at once, half as much each time it is repeated in a combo. It also whips up
  // the goo, less each time too, as time in the air is time not growing.
  run.trick = way => {
    if (!run.canTrick()) return false;
    const { air, tricks } = run, L = scaleAt(ball.z);
    const key = TRICKS[tricks.last + way] ? tricks.last + way : way, again = tricks.done[key] || 0, times = run.nextAir(), coins = airPay(.25 * key.length, L) * times / 2 ** again;
    tricks.at = clock; tricks.last = key.length > 1 ? '' : way; tricks.done[key] = again + 1; tricks.count++; tricks.coins += coins;
    air.left = COMBO; air.best = Math.max(air.best, times);
    if (!again && key.length > 1) air.chain++;
    tricks.sticky = Math.min(5, tricks.sticky + .8 * key.length / 2 ** again);
    emit('trick', { key, coins });
    return true;
  };
  const emit = (type, data) => run.events.push({ type, ...data });
  function fling(thing, vx, vy, vz) { run.loose.push({ ...thing, vx, vy, vz, spin: random() * 12 - 6, life: 2.5 }); }

  run.holds = o => o.volume * o.item.dens * heaviness(ball.r) <= goo(levels.goo) * Math.max(run.sticky > 0 ? run.stickiness : 1, run.tricks.sticky ? 2.5 : 1) * ball.volume;

  function touch(cell, k, L) {
    const o = cell[k], top = Math.max(o.y + o.reach, o.y + 2 * o.r - o.reach);
    const dx = o.x - ball.x, dy = clamp(ball.y, o.y + o.reach, top) - ball.y, dz = o.z - ball.z;
    const gap = Math.hypot(dx, dy, dz) || 1e-6;
    if (gap > ball.r + o.reach) return;
    // The core squeezes whatever sticks to it, so a dense core makes the whole ball heavy.
    const mass = ball.stuff * D, itemMass = o.volume * o.item.dens;
    if (run.holds(o)) {  // sticks: momentum is shared with the new mass
      const keep = mass / (mass + itemMass);
      ball.vx *= keep; ball.vy *= keep; ball.vz *= keep;
      ball.stuff += itemMass; ball.volume += o.volume;
      ball.r = Math.cbrt(ball.volume / 4.19);
      cell.splice(k, 1);
      run.picked++; run.haul += worth(o);
      if (run.air.chain) { run.air.grabs++; if (!run.grind) run.air.left = Math.min(COMBO, run.air.left + GRAB_TIME); }
      if (!run.biggest || o.r > run.biggest.r) run.biggest = o;
      emit('stick', { thing: o, share: o.r / ball.r });
      return;
    }
    const nx = dx / gap, ny = dy / gap, nz = dz / gap, into = ball.vx * nx + ball.vy * ny + ball.vz * nz;
    if (into <= 0) return;
    const heft = itemMass * 2;             // rooted to the ground, so heavier than it looks
    const push = 1.35 * into * heft / (mass + heft), hard = into / L;
    ball.vx -= push * nx; ball.vy -= push * ny; ball.vz -= push * nz;
    ball.vx -= Math.sign(dx) * 1.5 * L;    // glance off, so nothing pins the ball head-on
    if (mass > heft * 1.5 || run.grind) {  // nothing may block a rail
      const kick = 1.2 * into;
      cell.splice(k, 1);
      fling(o, nx * kick, Math.abs(kick) * .6 + 5 * L, nz * kick);
      emit('smash', { thing: o, hard });
    } else {
      o.wobble = 1;
      run.bumped = { name: o.item.name, at: clock };
      if (hard > 1.5) emit('bump', { thing: o, hard });
      if (hard > 7) {                      // a real wallop knocks bits off
        ball.stuff *= .94; ball.volume *= .94; ball.r = Math.cbrt(ball.volume / 4.19);
        emit('shed', {});
      }
    }
  }

  run.launch = (power, aim) => {
    const v = slingSpeed(levels.sling) * power * L0;
    ball.vx = Math.sin(aim) * v; ball.vz = Math.cos(aim) * v; ball.vy = v * .05;
    emit('launch', { power });
  };

  // Where the middle of the ball is when it sits on a rail. On the lip a big ball sits a little higher, about where the bank would hold it.
  const onRail = (l, s) => { const [x, z] = place(s, l.x), L = scaleAt(z); return [x, groundAt(x, z) + ball.r + (l.side ? clamp(.3 * ball.r, RAIL * L, .5 * L) : 2 * RAIL * L), z]; };
  // The ball glides onto the rail from where it was. It tips back toward the side it came from: on a wall, down into the pipe.
  // lean is the balance, and off it goes at 1 or -1. dx and dy are what is left of the glide, up is the hop, in steps.
  function grab(rail, s, L) {
    landed(L);
    const [x, y] = onRail(rail, s), lean = .2 * (Math.sign(ball.x - x) || 1);
    run.grind = { rail, dx: (ball.x - x) / L - TIP * lean, dy: (ball.y - y) / L, up: 0, rise: 0, lean, time: 0, coins: 0 };
    ball.grounded = true;
    emit('grind', {});
  }
  // Falling pays for the steps ground and ends the combo. Riding to the end is a trick, unless it was only the tail of one.
  function letGo(how, up, sideways, L) {
    const { rail, coins } = run.grind, { air, grinds } = run, times = how === 'fall' ? 1 : run.nextAir(), pay = coins * times;
    ball.vy += up * L; ball.vx += sideways * L;
    grinds.count++; grinds.coins += pay; air.best = Math.max(air.best, times);
    if (how === 'fall') lose();
    if (how === 'end') { air.chain++; air.left = COMBO; }
    run.grind = null; spent = rail;
    emit('grindend', { how, coins: pay, times });
  }
  // The thumb moves the balance directly, once settled on the rail. Swiping it right off the end is jumping off.
  run.nudge = by => {
    const r = run.grind;
    r.lean += by * Math.min(1, 2 * r.time);
    if (by * r.lean > 0 && Math.abs(r.lean) > .9) letGo('off', 7, Math.sign(r.lean) * (r.lean * r.rail.side > 0 ? 1 : 5), scaleAt(ball.z));
  };
  run.hop = () => { ball.grounded = false; run.grind.rise = 10; emit('hop', {}); };
  const airDrag = (speed, L, size) => .004 * (speed / L) ** 2 / (D * size) * L; // heavy balls shrug it off
  const groundDrag = (L, size) => G * L * .05 * Math.sqrt(heaviness(L) / D) / Math.max(.15, size) ** .9;
  function ride(dt, steer, L, s, size) {
    const r = run.grind, { rail } = r, a = onRail(rail, s - .2), b = onRail(rail, s + .2), end = rail.s + rail.length;
    const far = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), [tx, ty, tz] = b.map((v, i) => (v - a[i]) / far);
    let pace = r.time ? ball.vx * tx + ball.vy * ty + ball.vz * tz : Math.hypot(ball.vx, ball.vy, ball.vz);
    pace -= dt * (G * L * ty * 5 / 7 + airDrag(pace, L, size) + (ball.grounded ? groundDrag(L, size) : 0));
    if (pace < PACE * L) pace = Math.min(PACE * L, Math.max(0, pace) + 30 * L * dt);
    ball.vx = tx * pace; ball.vy = ty * pace; ball.vz = tz * pace; ball.z += ball.vz * dt;
    const next = stepsAt(ball.z), [x, y] = onRail(rail, next), Lnow = scaleAt(ball.z);
    r.time += dt; r.dx *= Math.exp(-9 * dt); r.dy *= Math.exp(-9 * dt);
    r.coins += (Math.min(next, end) - s) * GRIND_PAY * L;
    // It wants to tip farther the way it already does, faster the longer it goes on, and in the air too. Near the middle it is calm.
    r.lean += Math.min(1, 2 * r.time) * Math.min(2.2, 1.4 + .2 * r.time) * (Math.abs(r.lean) < CALM ? .4 : 1) * r.lean * dt;
    if (ball.grounded) r.lean += 2.5 * steer * dt; // the arrow keys
    else { r.rise -= G * dt; r.up += r.rise * dt; }
    const tipped = clamp(r.lean, -1, 1);
    ball.x = x + (r.dx + TIP * tipped) * Lnow; ball.y = y + (r.dy + r.up - .25 * tipped * tipped) * Lnow;
    const back = !ball.grounded && r.up <= 0;
    if (back) r.lean += .15 * Math.sign(r.lean); // every landing shakes it
    if (next > end) letGo(r.time > .5 ? 'end' : 'off', ball.grounded ? 8 : r.rise, -3 * rail.side, L);
    else if (r.up <= 0 && Math.abs(r.lean) > 1) letGo('fall', 2, Math.sign(r.lean) * (r.lean * rail.side > 0 ? 1 : 6), L); // barely over the back of the wall
    else if (back) {
      r.up = 0; ball.grounded = true; run.tricks.last = '';
      run.air.chain++; run.air.left = COMBO;
      emit('hopped', { times: run.nextAir() });
    }
  }

  function roll(dt, steer, L, s, size) {
    const across = ball.x / L - centerAt(s), side = Math.sign(across), e = .1 * L, onBank = Math.abs(across) > TRACK - 1;
    const drift = () => ball.vz * (centerAt(s + .5) - centerAt(s - .5) + ball.x / L / GROWTH); // the lip's own sideways speed
    // Slope under the ball, from a small footprint so tiny ridges do not jolt a big ball.
    const sx = (groundAt(ball.x + e, ball.z) - groundAt(ball.x - e, ball.z)) / (2 * e);
    const sz = (groundAt(ball.x, ball.z + e) - groundAt(ball.x, ball.z - e)) / (2 * e);
    const up = 1 / Math.hypot(sx, 1, sz), nx = -sx * up, nz = -sz * up;
    const floor = groundAt(ball.x, ball.z) + ball.r * (onBank ? Math.hypot(1, sx) : 1); // rest against a steep bank, not in it
    // Rolling up the bank the goo reaches farther, as the lip is hard to climb all the way to.
    const sideways = ball.vx - drift(), rising = ball.vy + SLOPE * ball.vz;
    const rail = rails.find(l => l !== spent && s > l.s && s < l.s + l.length - 2 && Math.abs(across - l.x) < (l.side && ball.grounded ? 1.2 : .7));
    if (rail && ball.y < onRail(rail, s)[1] + .05 * L && (ball.grounded ? rail.side * sideways >= 0 : rising < (rail.side ? 0 : 4 * L))) {
      if (Math.abs(sideways) < STEEP * ball.vz) return grab(rail, s, L);
      if (!rail.side && ball.grounded) { spent = rail; ball.vy += 5 * L; emit('over', {}); } // straight across: a bump
    }
    const wasGrounded = ball.grounded;
    ball.grounded = ball.y <= floor + .02 * L;
    if (ball.grounded) {
      landed(L);
      if (run.air.left > 0 && (run.air.left -= dt) <= 0) lose();
    } else run.hang += dt;

    const g = G * L;
    ball.vy -= g * dt;
    if (ball.y <= floor) {
      ball.y = floor;
      const into = ball.vx * nx + ball.vy * up + ball.vz * nz;
      if (into < 0) {
        const bounce = into < -6 * L && !onBank ? 1.25 : 1, before = Math.hypot(ball.vx, ball.vy, ball.vz);
        ball.vx -= into * nx * bounce; ball.vy -= into * up * bounce; ball.vz -= into * nz * bounce;
        if (onBank && into < -1.5 * L) {   // dropping back into the halfpipe keeps all your speed
          const keep = before / Math.hypot(ball.vx, ball.vy, ball.vz);
          ball.vx *= keep; ball.vy *= keep; ball.vz *= keep;
        }
        if (!wasGrounded && into < -4 * L) emit('land', { hard: -into / L });
      }
    }
    const f = featureAt(featureIndex(s));
    const inPool = ball.grounded && f?.kind === 'pool' && Math.hypot(across - f.x, s - f.s) < f.r + size * .3 ? f.type : null;
    if (inPool && inPool !== run.pool) {
      const p = POOLS[inPool];
      if (p.goo) { run.sticky = 5; run.stickiness = p.goo; }
      if (p.ink) run.ink = p.ink;
      emit('pool', { pool: inPool });
    }
    run.pool = inPool;
    const pool = POOLS[inPool], ramp = ball.grounded && f?.kind === 'ramp' && s > f.s && s < f.s + RAMP_LENGTH && Math.abs(across - f.x) < f.r;

    if (f?.kind === 'band' && Math.abs(across - f.x) < f.r && s > f.s && s < f.s + 3 && lastBand !== f.s && ball.y - ball.r < groundAt(ball.x, ball.z) + 2 * L) {
      lastBand = f.s;
      ball.vz += slingSpeed(levels.sling) * .45 * L;
      ball.vy += 4 * L;
      emit('boing', {});
    }

    const speed = Math.hypot(ball.vx, ball.vy, ball.vz) || 1e-6;
    let slow = airDrag(speed, L, size);
    if (ball.grounded) {
      // A rolling ball spends 2/7 of the pull of the slope on spin, and rough ground stops small balls.
      ball.vx -= dt * g * nx * up * 2 / 7; ball.vz -= dt * g * nz * up * 2 / 7;
      slow += groundDrag(L, size) + speed * (pool?.drag || 0);
      ball.vz += (ramp ? 30 : pool?.boost || 0) * L * dt;
    }
    const keep = Math.max(0, 1 - slow * dt / speed);
    ball.vx *= keep; ball.vy *= keep; ball.vz *= keep;
    // A nudge only turns the ball: speed is untouched, and grip limits how sharply a fast one turns.
    const pace = Math.hypot(ball.vx, ball.vz), heading = Math.atan2(ball.vx, ball.vz);
    const turn = steer * Math.min(2, (ball.grounded ? 20 : 7) * L / (pace + 1e-6)) * dt;
    if (Math.sign(steer) * heading < 1) { ball.vx = Math.sin(heading + turn) * pace; ball.vz = Math.cos(heading + turn) * pace; }

    if (Math.abs(across) > LIP) {          // off the lip: outward speed turns into height, then the ball drops back in
      const out = side * (ball.vx - drift()), home = drift() - side * 1.5 * L;
      if (out > 0 && ball.y < floor + L && ball.vy + SLOPE * ball.vz > 0) { // not while dropping in from a jump
        const pop = Math.hypot(out, ball.vy + SLOPE * ball.vz);
        ball.vy = pop - SLOPE * ball.vz; ball.vx = home;
        if (pop > 5 * L) emit('air', { pop: pop / L });
      } else ball.vx += (home - ball.vx) * Math.min(1, 12 * dt);
    }
    ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.z += ball.vz * dt;
    if (ramp && stepsAt(ball.z) > f.s + RAMP_LENGTH) emit('air', { pop: 4 * f.tall });
  }

  run.step = (dt, steer) => {
    clock += dt;
    const L = scaleAt(ball.z), s = stepsAt(ball.z), size = ball.r / L, g = G * L;
    if (run.grind) ride(dt, steer, L, s, size); else roll(dt, steer, L, s, size);
    const queasy = POOLS[run.pool]?.queasy || 0;
    run.queasy = clamp(run.queasy + dt * (queasy ? 5 * queasy : -.22), 0, Math.max(run.queasy, queasy));
    run.sticky -= dt;
    if (ball.grounded) run.tricks.sticky = Math.max(0, run.tricks.sticky - dt); // it keeps until the landing

    stock();
    const cellNow = Math.floor(s / CELL), span = Math.ceil(size + 1);
    for (let i = cellNow - span; i <= cellNow + span + 1; i++) {
      const cell = run.items.get(i) || [];
      for (let k = cell.length - 1; k >= 0; k--) touch(cell, k, L);
    }
    for (const o of run.loose) {
      o.vy -= g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.life -= dt;
      const y = groundAt(o.x, o.z);
      if (o.y < y) { o.y = y; o.vy = Math.abs(o.vy) * .4; o.vx *= .7; o.vz *= .7; }
    }
    run.loose = run.loose.filter(o => o.life > 0);

    run.distance = Math.max(run.distance, ball.z);
    stall = ball.vz < 1.2 * L && !run.grind ? stall + dt : 0;
    if (s >= END) { landed(L); run.over = 'win'; }
    else if (stall > 1.2) run.over = clock - run.bumped?.at < 2.5 ? 'bump' : size < .55 ? 'small' : 'slow';
  };
  stock();
  return run;
}
