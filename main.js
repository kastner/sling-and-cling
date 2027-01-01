import * as THREE from 'three';
import * as S from './sim.js';
import { ITEMS, POST } from './items.js';
import { TRICKS } from './tricks.js';
import { buildModel } from './models.js';
import { createWorld } from './world.js';
import { createSling } from './sling.js';
import { GATES, createFinish } from './finish.js';
import { createPost } from './post.js';
import { audio } from './audio.js';
import { encodeSave, decodeSave } from './code.js';

const $ = id => document.getElementById(id);
const { clamp, damp } = THREE.MathUtils;
const UP = new THREE.Vector3(0, 1, 0), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Saved progress: this browser, plus the artifact's own per-person storage when it has one.
// A browser that won't store anything gets a save code on screen, also kept in the address so a reload is safe.
const KEY = 'sling-and-cling';
let save = { coins: 0, earned: 0, best: 0, haul: 0, runs: 0, stars: 0, laps: 0, air: 0, hops: 0, tricks: [], erased: 0, muted: false, levels: { sling: 0, goo: 0, core: 0, coins: 0 } }, cloud = null, found = null, writing = Promise.resolve();
let blocked = false;
const fromCode = kept => counted({ ...save, tries: null, runs: 3, best: 0, ...kept, haul: 0, earned: kept.coins }, true);
// tries holds the runs each hill took, the current one last. A hill stops counting once it is finished.
// Saves from before runs were kept per hill can't be sure, so hills before number `since` get a plus sign.
function counted(s, unsure = s.laps > 0 || s.best >= S.zAt(S.END)) {
  return s.tries ? s : { ...s, tries: [...Array(s.laps).fill(0), unsure ? 0 : s.runs], since: unsure ? s.laps + 1 : 0 };
}
try {
  localStorage.setItem(KEY + '-test', 1); localStorage.removeItem(KEY + '-test');
  save = counted({ ...save, ...JSON.parse(localStorage.getItem(KEY)) });
} catch {
  blocked = true;
  const kept = decodeSave(location.hash.slice(1));
  save = kept ? fromCode(kept) : counted(save);
}
function store() {
  save.updated = Date.now();
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch {}
  if (blocked) history.replaceState(null, '', '#' + encodeSave(save));
  if (cloud) { const copy = structuredClone(save); writing = writing.then(() => cloud.set(copy)).catch(() => {}); }
}
async function connectCloud() {
  const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]);
  if (!db || !user) return;
  const doc = db.doc(`data/users/${await user.id()}/save`), snap = await doc.get();
  found = { doc, data: snap.exists ? structuredClone(snap.data()) : save };
  if (mode === 'ready' && !drag) reset();
}
// The cloud save can turn up mid-run, so it is only taken on between runs. The richer save wins,
// unless the other one was started from scratch since.
function adopt() {
  const theirs = counted({ ...save, laps: 0, erased: 0, tries: null, ...found.data }), newer = theirs.erased - save.erased || theirs.earned - save.earned || theirs.updated - save.updated;
  if (newer > 0) save = theirs;
  cloud = found.doc; found = null; blocked = false;
  store(); applyMute();
}

// ---------- Scene
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(62, 1, .1, 100);
S.setHill(save.laps);
const post = createPost(renderer), world = createWorld(scene), sling = createSling(scene), finish = createFinish(scene);
const sun = new THREE.DirectionalLight(0xffffff, 2.6), ambient = new THREE.HemisphereLight(0xffffff, 0xd9b8e8, 1.7);
sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0008;
scene.add(sun, sun.target, ambient);

// Every item, wherever it is (on the hill, in the air, on the ball), is drawn from one instanced mesh per kind.
const CAP = 70, itemMaterial = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), kinds = {};
for (const id of [...ITEMS.map(i => i.id), POST.id, 'strap']) {
  const mesh = kinds[id] = new THREE.InstancedMesh(buildModel(id), itemMaterial, CAP);
  mesh.count = 0; mesh.visible = false; mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
}
function draw(id, matrix) { const m = kinds[id]; if (m.count < CAP) m.setMatrixAt(m.count++, matrix); }

const ballLook = new THREE.IcosahedronGeometry(1, 3);
{ // a lumpy patchwork core
  const p = ballLook.attributes.position, v = new THREE.Vector3(), colors = [];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); v.multiplyScalar(1 + .05 * Math.sin(v.x * 7) * Math.sin(v.y * 6 + 1) * Math.sin(v.z * 8)); p.setXYZ(i, v.x, v.y, v.z); }
  for (let i = 0; i < p.count; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, shade = (Math.floor(Math.atan2(p.getZ(i), x) * 1.9 + 9) + Math.floor(y * 2.5 + 9)) % 2 ? 1 : .55; for (let k = 0; k < 9; k++) colors.push(shade); }
  ballLook.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  ballLook.computeVertexNormals();
}
const CORE = [0xff7fb0, 0xff5136, 0xe08a4a, 0xa9a3c9, 0x8fa3b8, 0x7b78a8, 0xffe45c], coreColor = new THREE.Color(), tint = new THREE.Color();
const core = new THREE.Mesh(ballLook, new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 70, specular: 0x888888, emissive: 0xffe45c, emissiveIntensity: 0 }));
const pose = new THREE.Object3D();           // the shape and twist of a trick, over whatever the ball is doing
core.castShadow = true; pose.add(core); scene.add(pose);

const SLING = [[0xff9ecb], [0xffc93f], [0x4fd18b], [0x4a4a63], [0x4fa8ff], [0xd8dee9], [0xa04dff, 0x2f8bff, 0x2fd06b, 0xffe033, 0xff8a1f, 0xff2f4f]];
// Dots on the ground along the exact line of the shot.
const guide = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, .3, 8), new THREE.MeshBasicMaterial({ color: 0x38194f }), 14);
guide.frustumCulled = false; scene.add(guide);

const flag = new THREE.Group();
{ const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 4).translate(0, 2, 0), new THREE.MeshLambertMaterial({ color: 0xffffff })), cloth = new THREE.Mesh(new THREE.BoxGeometry(1.5, .95, .08).translate(.75, 3.5, 0), new THREE.MeshLambertMaterial({ color: 0xff2f4f })); flag.add(pole, cloth); flag.rotation.y = Math.PI; flag.traverse(m => { m.castShadow = true; }); scene.add(flag); }

// Blocky particles, sized and flung in units of the local scale.
const bits = [], bitMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), 320);
bitMesh.frustumCulled = false; bitMesh.setColorAt(0, tint); scene.add(bitMesh);
const CONFETTI = [0xff4d6d, 0xffd23f, 0x3ddc97, 0x4fa8ff, 0xc77dff, 0xffffff];
function burst(at, n, colors, { speed = 5, size = .16, life = .8, spread = .4, vz = 0 } = {}) {
  const L = S.scaleAt(at.z);
  for (let i = 0; i < n && bits.length < 320; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(speed * L * (.4 + Math.random() * .8));
    v.y = Math.abs(v.y) * 1.3; v.z += vz;
    bits.push({ p: new THREE.Vector3().randomDirection().multiplyScalar(spread * L).add(at), v, spin: Math.random() * 6, size: size * L * (.5 + Math.random()), life: life * (.6 + Math.random() * .6), age: 0, color: colors[i % colors.length], g: 14 * L });
  }
}

// ---------- Game state
let mode = 'load', run, stuck, time = 0, pull = 0, aim = 0, drag = null, steer = 0, zone = 0, combo = 0, comboEnd = 0, shake = 0, lift = 0, winning = 0, gate = 0, pulse = 0, soak = 0, act = null;
const spin = new THREE.Quaternion(), camOffset = new THREE.Vector3(), look = new THREE.Vector3(), ballPos = new THREE.Vector3();
const seeded = seed => () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

function setMode(m) { mode = document.body.dataset.mode = m; }
function reset() {
  if (found) adopt();
  drag = act = null; hush();
  run = S.createRun(save.levels, seeded(save.runs * 7919 + 1));
  stuck = []; bits.length = 0; spin.identity(); pull = aim = steer = combo = zone = lift = winning = gate = 0; core.visible = true; camOffset.set(0, 0, 0);
  core.material.color.copy(coreColor.setHex(CORE[S.tier(save.levels.core)])); core.material.emissiveIntensity = 0; sling.setColors(SLING[S.tier(save.levels.sling)]);
  if (save.best) { const z = save.best, x = S.place(S.stepsAt(z), -5)[0]; flag.position.set(x, S.groundAt(x, z), z); flag.scale.setScalar(S.scaleAt(z)); }
  flag.visible = !!save.best;
  $('trip').firstChild.hidden = !save.best; $('trip').firstChild.style.bottom = tripShare(save.best);
  renderShop(); setMode('ready'); placeBall(0); sling.settle(run.ball);
}

const meters = m => m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 1e4 ? 2 : m < 1e5 ? 1 : 0)} km`;
const girth = r => r < .5 ? `${Math.round(r * 200)} cm` : r < 500 ? `${(r * 2).toFixed(r < 5 ? 1 : 0)} m` : `${(r / 500).toFixed(1)} km`;
const short = n => n < 1e4 ? String(n) : n < 999500 ? `${(n / 1000).toFixed(n < 99950 ? 1 : 0)}k` : `${(n / 1e6).toFixed(1)}M`;
const ARROWS = { U: '↑', D: '↓', L: '←', R: '→' }, secs = t => `${t.toFixed(1)}s`, times = n => `x${+n.toFixed(1)}`;
// "hill 1 in 14 runs", or nothing when nobody counted
const took = hill => { const n = save.tries[hill]; return n ? `hill ${hill + 1} in ${n}${hill < save.since ? '+' : ''} run${n === 1 ? '' : 's'}` : ''; };
const timers = {};
function flash(id, text, ms) { $(id).textContent = text; $(id).classList.toggle('huge', text.length < 2); $(id).classList.add('on'); clearTimeout(timers[id]); timers[id] = setTimeout(() => $(id).classList.remove('on'), ms); }

function hush() { $('say').classList.remove('on'); $('caught').classList.remove('on'); }

const COIN = '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#ffc21a" stroke="#d98a00" stroke-width="3"/><path d="m16 8 2.4 5 5.6.7-4.100 3.800 1.100 5.500-5-2.700-5 2.700 1.100-5.500L8 13.700l5.600-.7z" fill="#fff3b8"/></svg>';
const CARDS = {
  sling: ['#ff8a1f', '#c55f00', '<path d="M24 46V28M24 28C14 26 11 18 11 8M24 28c10-2 13-10 13-20" stroke="#7a3f12" stroke-width="7"/><path d="M11 10c4 12 22 12 26 0" stroke="#fff" stroke-width="3.500"/><circle cx="24" cy="19" r="6" fill="#ff4d6d"/>'],
  goo: ['#ff4d8d', '#c21f5f', '<path d="M24 5c7 10 13 16 13 24a13 13 0 0 1-26 0c0-8 6-14 13-24z" fill="#ffe0ee"/><path d="M17 29a7 7 0 0 0 6 8" stroke="#ff4d8d" stroke-width="4"/><circle cx="8" cy="12" r="3.500" fill="#ffe0ee"/><circle cx="41" cy="15" r="4" fill="#ffe0ee"/>'],
  core: ['#3f8cff', '#1c5cc0', '<circle cx="24" cy="25" r="18" fill="#dbeaff"/><path d="M8 18c10 6 22 6 32 0M8 33c10-6 22-6 32 0M24 7v36" stroke="#3f8cff" stroke-width="4"/>'],
  coins: ['#1fb573', '#0e7f4d', '<ellipse cx="24" cy="38" rx="15" ry="6" fill="#d98a00"/><ellipse cx="24" cy="34" rx="15" ry="6" fill="#ffc21a"/><ellipse cx="24" cy="28" rx="15" ry="6" fill="#d98a00"/><ellipse cx="24" cy="24" rx="15" ry="6" fill="#ffc21a"/><ellipse cx="24" cy="18" rx="15" ry="6" fill="#d98a00"/><ellipse cx="24" cy="14" rx="15" ry="6" fill="#ffe27a"/>'],
};
const bonus = () => S.income(save.levels.coins) * (1 + save.laps), finished = () => save.best >= S.zAt(S.END);
function renderShop() {
  $('purse').innerHTML = COIN + short(save.coins);
  const run = `run ${save.tries[save.laps] + 1}${save.laps < save.since ? '+' : ''}`;
  const facts = [save.laps && `hill ${save.laps + 1}, coins x${save.laps + 1}`, finished() ? took(save.laps) : save.best && run, save.best && `best ${meters(save.best)}`, save.air && `longest air ${secs(save.air)}`].filter(Boolean).join(', ');
  $('best').textContent = facts ? facts[0].toUpperCase() + facts.slice(1) : 'Roll up the world';
  $('keep').hidden = !blocked;
  $('keep').textContent = save.best || save.laps ? `Save code ${encodeSave(save)}` : 'Got a save code?';
  $('restart').classList.toggle('glow', finished());
  $('cards').innerHTML = Object.entries(CARDS).map(([key, [color, dark, icon]]) => {
    const level = save.levels[key], cost = S.upgradeCost(key, level), full = level >= S.MAX_LEVEL;
    return `<button data-key="${key}" class="${!full && cost > save.coins ? 'poor' : ''}" style="--c:${color};--d:${dark}"><h2>${S.UPGRADES[key].name}</h2><svg viewBox="0 0 48 48" fill="none" stroke-linecap="round">${icon}</svg><small>${S.UPGRADES[key].tiers[S.tier(level)]}</small><span class="meter"><i style="width:${full ? 100 : level % 4 * 25 + 8}%"></i></span><span class="price">${full ? 'Max' : short(cost)}</span></button>`;
  }).join('');
}
$('cards').onclick = e => {
  const key = e.target.closest('button')?.dataset.key;
  if (!key || mode !== 'ready' || drag) return;
  const level = save.levels[key], cost = S.upgradeCost(key, level);
  if (level >= S.MAX_LEVEL || cost > save.coins) return audio.play('denied');
  save.coins -= cost; save.levels[key]++;
  audio.play('buy');
  store(); reset();
  burst(new THREE.Vector3(run.ball.x, run.ball.y, run.ball.z), 24, CONFETTI, { speed: 9 });
  if (S.tier(level + 1) > S.tier(level)) flash('say', `${S.UPGRADES[key].tiers[S.tier(level + 1)]}!`, 1300);
  else if (key === 'core') flash('say', 'Core is bae', 1300);
};
// Starting over: a new hill with a coin bonus once this one is finished, or a clean slate at any time.
function askAgain() {
  const next = save.laps + 2, done = finished();
  $('again').querySelector('h2').textContent = done ? 'Ready for a new hill?' : 'Start over?';
  $('again').querySelector('p').textContent = done
    ? `Hill ${next} has new twists, and everything there pays x${next} coins. Your coins and upgrades go back to zero. Your stars stay in the sky.`
    : `Reach the finish line and you can start a new hill where everything pays x${next} coins.`;
  const brag = save.tries.map((_, hill) => hill < save.laps || done ? took(hill) : '').filter(Boolean).join(', ');
  if (brag) $('again').querySelector('p').textContent += ` You finished ${brag}.`;
  $('newhill').hidden = !done; $('newhill').textContent = `Start hill ${next}`;
  $('erase').textContent = 'Erase everything'; $('erase').classList.remove('sure');
  $('again').showModal();
}
function startOver(kept) {
  save = { ...save, coins: 0, best: 0, haul: 0, levels: { sling: 0, goo: 0, core: 0, coins: 0 }, ...kept };
  store();
  writing.then(() => location.reload());   // rolls out the new hill
}
$('restart').onclick = () => { if (mode === 'ready' && !drag) askAgain(); };
$('newhill').onclick = () => startOver({ laps: save.laps + 1, tries: [...save.tries, 0] });
$('erase').onclick = () => {
  if ($('erase').classList.contains('sure')) return startOver({ earned: 0, runs: 0, stars: 0, laps: 0, air: 0, hops: 0, tricks: [], tries: [0], since: 0, erased: Date.now() });
  $('erase').classList.add('sure'); $('erase').textContent = 'Tap again to erase it all';
};
for (const d of document.querySelectorAll('dialog')) d.onclick = e => { if (e.target === d || e.target.className === 'close') d.close(); };
$('keep').onclick = $('showcode').onclick = () => {
  if (mode !== 'ready' || drag) return;
  $('again').close();
  $('codewhy').textContent = blocked ? 'This browser won\'t remember your game. Write this code down, and type it in next time to carry on from here.' : 'Type this code into another phone or browser to carry on from here.';
  $('copy').textContent = encodeSave(save); $('copynote').textContent = 'Tap the code to copy it';
  $('typed').value = ''; $('codenote').textContent = 'Loading a code replaces the game you have here.'; $('codenote').classList.remove('bad');
  $('codes').showModal();
};
$('copy').onclick = () => navigator.clipboard.writeText($('copy').textContent).then(() => 'Copied', () => 'This browser won\'t copy, so write it down').then(note => { $('copynote').textContent = note; });
$('load-code').onsubmit = e => {
  e.preventDefault();
  const kept = decodeSave($('typed').value);
  if (!kept) { $('codenote').textContent = 'That code doesn\'t work. Check it for a typo.'; $('codenote').classList.add('bad'); return audio.play('denied'); }
  save = { ...fromCode(kept), erased: Date.now() };   // so it beats whatever the cloud has
  store();
  writing.then(() => location.reload());
};
$('tricks').onclick = () => {
  if (mode !== 'ready' || drag) return;
  $('moves').innerHTML = Object.entries(TRICKS).map(([key, { name }]) => `<dt>${[...key].map(way => ARROWS[way]).join(' ')}</dt><dd>${save.tricks.includes(key) ? name : '???'}</dd>`).join('');
  $('book').showModal();
};
$('mute').onclick = () => { save.muted = !save.muted; applyMute(); store(); };
function applyMute() { audio.setMuted(save.muted); $('mute').setAttribute('aria-pressed', save.muted); }

const WHY = {
  bump: () => `${run.bumped.name} stopped you. More Goo picks it up, a denser Core plows through.`,
  small: () => 'The world outgrew your ball. Roll up more on the way down, or buy Goo.',
  slow: () => 'Out of momentum. A denser Core or a better Slingshot keeps you moving.',
  win: () => 'Your ball flew off the end of the hill and became a star.',
};
let record = false;
function bank() {
  const pay = S.payout(run, bonus()), farther = run.distance > save.best;
  const { count, coins, longest, best } = run.air, floaty = longest > save.air;
  const crossed = run.over === 'win' && !finished();
  if (!finished()) save.tries[save.laps]++;
  record = farther || floaty || run.haul > save.haul;
  $('far').textContent = meters(run.distance);
  $('record').hidden = !record; $('record').textContent = crossed ? `H${took(save.laps).slice(1)}!` : farther ? 'Farthest yet!' : floaty ? 'Longest air yet!' : 'Best haul yet!';
  const rows = [...finished() ? [] : [['Run', save.tries[save.laps] + (save.laps < save.since ? '+' : '')]], ['Distance', short(Math.round(run.distance))], [`${run.picked} thing${run.picked === 1 ? '' : 's'} rolled up`, short(Math.round(run.haul))]];
  if (count) rows.push([`${count} big air${count === 1 ? '' : 's'}`, short(Math.round(coins))], ['Longest air', secs(longest) + (floaty ? ' ★' : `, best ${secs(save.air)}`)]);
  if (run.grinds.count) rows.push([`${run.grinds.count} grind${run.grinds.count === 1 ? '' : 's'}`, short(Math.round(run.grinds.coins))]);
  if (run.tricks.count) rows.push([`${run.tricks.count} trick${run.tricks.count === 1 ? '' : 's'}`, short(Math.round(run.tricks.coins))]);
  if (best > 1) rows.push(['Best combo', times(best)]);
  if (save.levels.coins) rows.push(['Income', `x${S.income(save.levels.coins)}`]);
  if (save.laps) rows.push([`Hill ${save.laps + 1} bonus`, `x${save.laps + 1}`]);
  if (run.biggest) rows.push(['Biggest catch', run.biggest.item.name]);
  $('facts').innerHTML = rows.map(([label, value]) => `<dt>${label}</dt><dd>${value}</dd>`).join('');
  $('why').textContent = WHY[run.over]();
  $('next').innerHTML = `${COIN}Collect ${short(pay)}`;
  save.coins += pay; save.earned += pay; save.runs++; save.best = Math.max(save.best, run.distance); save.haul = Math.max(save.haul, run.haul); save.air = Math.max(save.air, longest); save.stars += run.over === 'win';
  store();
}
function showResult() {
  setMode('over');
  audio.roll({ speed: 0, size: 0, surface: 'cloth', air: true });
  if (run.over !== 'win') audio.play(record ? 'record' : 'end');
  hush();
  if (record) burst(ballPos, 120, CONFETTI, { speed: 16, life: 2, spread: 2 });
}
$('next').onclick = () => { const won = run.over === 'win'; audio.play('coin'); reset(); if (won) askAgain(); };

// ---------- Input: pull back to launch, then drag left or right to nudge. On a rail a drag moves the balance and a flick up hops.
const view = $('view'), keys = {};
const reach = () => innerWidth * .2;        // a drag this long steers as hard as it goes
view.onpointerdown = e => {
  if (drag || mode !== 'ready' && mode !== 'roll') return;
  view.setPointerCapture(e.pointerId);
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e, stroke: { x: 0, y: 0 } };
};
view.onpointermove = e => {
  if (e.pointerId !== drag?.id) return;
  // A swipe is the thumb going fast, one way, for 30 pixels. Slowing down, resting or turning starts another.
  const { last, stroke } = drag, x = e.clientX - last.clientX, y = e.clientY - last.clientY, far = Math.hypot(x, y), gap = e.timeStamp - last.timeStamp;
  const slow = far < .3 * Math.min(30, gap), turned = gap > 80 || x * stroke.x + y * stroke.y < .5 * far * Math.hypot(stroke.x, stroke.y);
  if (slow) drag.stroke = { x: 0, y: 0 }; else if (turned) drag.stroke = { x, y }; else { stroke.x += x; stroke.y += y; }
  const s = drag.stroke, wide = Math.abs(s.x) > Math.abs(s.y), riding = mode === 'roll' && run.grind && run.ball.grounded;
  if (riding && !s.done && (slow || wide)) { run.nudge(-x / reach()); s.done = !run.grind; } // the thumb moves the dot, but flicking up does not
  if (riding || s.done) drag.x = e.clientX;    // the rest of a swipe does not steer
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.last = e;
  if (mode === 'ready') { const was = pull; pull = clamp(dy / (innerHeight * .26), 0, 1); aim = clamp(dx / (innerWidth * .45), -1, 1) * .55; if (Math.abs(pull - was) > .012) audio.play('stretch', { pitch: pull }); }
  if (mode === 'roll') {
    steer = clamp(-dx / reach(), -1, 1);
    if (Math.abs(dx) > reach()) drag.x = e.clientX - Math.sign(dx) * reach(); // so turning back answers at once
    if (!s.done && Math.hypot(s.x, s.y) > 30) s.done = swipe(wide ? s.x < 0 ? 'L' : 'R' : s.y < 0 ? 'U' : 'D');
  }
};
view.onpointerup = e => { view.onpointermove(e); if (e.pointerId === drag?.id) { drag = null; steer = 0; if (mode === 'ready') launch(); } };
view.onpointercancel = view.onlostpointercapture = e => { if (e.pointerId === drag?.id) drag = null; }; // the pull springs back
// Wherever the thumb is now becomes the middle.
function recenter() { steer = 0; if (drag) drag.x = drag.last.clientX; }
// Up on a rail is a hop, and anything in the air is a trick. Says whether it came to anything.
function swipe(way) {
  if (mode !== 'roll') return false;
  if (run.grind && run.ball.grounded && way === 'U') run.hop(); else if (!run.trick(way)) return false;
  recenter();
  return true;
}
const WAYS = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', ' ': 'U' };
function launch() {
  if (pull < .15) return;
  placeBall(0); run.launch(pull, aim); setMode('roll'); if (save.runs < 3) flash('say', 'Drag to nudge the ball', 2600); pull = 0;
}
addEventListener('keydown', e => { keys[e.key] = true; if (!e.repeat && WAYS[e.key]) swipe(WAYS[e.key]); if (e.key === ' ' && mode === 'ready' && !document.querySelector('dialog[open]')) { pull = 1; launch(); } });
addEventListener('keyup', e => { keys[e.key] = false; });

// ---------- What the physics reports, turned into sights and sounds
const v3 = new THREE.Vector3(), q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), size3 = new THREE.Vector3(), upright = new THREE.Quaternion();
const on = {
  launch({ power }) { audio.play('launch', { gain: .5 + power / 2 }); shake = .5 * power; },
  stick({ thing, share }) {
    const b = run.ball, center = v3.set(thing.x, thing.y + thing.r, thing.z).sub(ballPos);
    center.setLength(Math.min(center.length(), b.r * .85 + thing.reach * .5));
    const undo = q.copy(spin).invert();
    stuck.push({ id: thing.item.id, r: thing.r, reach: thing.reach, at: center.clone().applyQuaternion(undo), turn: undo.clone().multiply(upright.setFromAxisAngle(UP, thing.yaw)) });
    if (stuck.length > 200) stuck.shift();
    combo = time < comboEnd ? combo + 1 : 0; comboEnd = time + 1.1;
    const at = v3.set(thing.x, thing.y + thing.r, thing.z);
    burst(at, 4 + share * 8, [0xffffff, CORE[S.tier(save.levels.core)]], { speed: 4, size: .1, life: .4, vz: b.vz * .6 });
    if (share > .75) { audio.play('bigpick'); pulse = Math.min(1, share); shake = .35; }
    else audio.play('pick', { size: Math.min(1, share), pitch: combo });
    const pay = Math.round(S.worth(thing) * bonus());
    flash('caught', thing.item.name + (pay ? ` +${short(pay)}` : ''), 900);
    $('size').firstChild.style.transform = 'scale(1.18)';
  },
  smash({ thing, hard }) { audio.play('smash'); shake = Math.min(1, hard / 16); burst(v3.set(thing.x, thing.y + thing.r, thing.z), 16, CONFETTI, { speed: 8 }); },
  bump({ thing, hard }) { audio.play('bump', { size: clamp(hard / 15, .2, 1) }); shake = Math.min(1, hard / 10); flash('caught', `${thing.item.name} won't budge!`, 1300); },
  shed() { for (const o of stuck.splice(-5)) { const at = o.at.clone().applyQuaternion(spin).add(ballPos), L = S.scaleAt(at.z); run.loose.push({ item: { id: o.id }, r: o.r, x: at.x, y: at.y, z: at.z, yaw: 0, vx: (Math.random() - .5) * 9 * L, vy: 9 * L, vz: (Math.random() - .3) * 9 * L, spin: 5, life: 2 }); } },
  land({ hard }) { audio.play('land', { size: clamp(hard / 18, .2, 1) }); shake = Math.min(.8, hard / 18); burst(new THREE.Vector3(ballPos.x, ballPos.y - run.ball.r, ballPos.z), 18, [0xffffff, 0xeadcc8], { speed: 7, life: .5 }); },
  air({ pop }) { audio.play('air', { size: clamp(pop / 20, 0, 1) }); },
  bigair({ hang, coins, times: by }) {
    const pay = Math.round(coins * bonus());
    flash('say', `${by > 1 ? `Air combo ${times(by)}!` : 'Big air!'} ${secs(hang)}${pay ? ` +${short(pay)}` : ''}`, 1400);
    audio.play('coin'); if (by > 1) audio.play('gate', { pitch: Math.min(8, by), gain: .7 }); pulse = Math.min(1, hang * .4 + by * .1);
    burst(ballPos, Math.min(140, hang * 40 * by), [0xffd23f, 0xffc21a, 0xffffff], { speed: 9, life: 1, vz: run.ball.vz });
  },
  grind() {
    recenter();
    audio.play('clank'); shake = .3; pulse = .35; flash('say', save.hops > 2 ? 'Grind!' : run.grinds.count % 2 ? 'Flick up to hop!' : 'Keep the dot centered!', save.hops > 2 ? 900 : 2200);
  },
  hop() { audio.play('air', { size: .3 }); },
  trick({ key, coins }) {
    const pay = Math.round(coins * bonus());
    act = { ...TRICKS[key], from: time, long: key.length > 1 ? .6 : .45 };
    if (!save.tricks.includes(key)) save.tricks = [...save.tricks, key];
    flash('say', `${act.name}!${pay ? ` +${short(pay)}` : ''}`, 1000);
    audio.play('air', { size: .7 }); audio.play('gate', { pitch: Math.min(8, run.air.chain), gain: .6 }); pulse = .35;
    burst(ballPos, key.length * 14, CONFETTI, { speed: 8, life: .7, vz: run.ball.vz });
  },
  hopped({ times: by }) {
    save.hops++; recenter();
    audio.play('clank'); audio.play('gate', { pitch: Math.min(8, by * 2), gain: .7 }); shake = .3; pulse = .5; flash('say', `Hop combo ${times(by)}!`, 900);
    burst(new THREE.Vector3(ballPos.x, ballPos.y - run.ball.r, ballPos.z), 20, [0xff3f9b, 0xffffff, 0xffd23f], { speed: 8, life: .6, vz: run.ball.vz });
  },
  grindend({ how, coins, times: by }) {
    const pay = Math.round(coins * bonus()), fell = how === 'fall', full = how === 'end';
    flash('say', `${fell ? 'Slipped off!' : by > 1 ? `Grind combo ${times(by)}!` : full ? 'Full grind!' : 'Grind!'}${pay ? ` +${short(pay)}` : ''}`, 1400);
    audio.play(fell ? 'bump' : 'coin'); if (full) audio.play('air', { size: .5 });
    if (full) { pulse = .6; burst(ballPos, 40, [0xff3f9b, 0xffffff, 0xffd23f], { speed: 9, life: 1, vz: run.ball.vz }); }
  },
  over() { audio.play('clank', { gain: .5 }); shake = .2; },
  boing() { audio.play('boing'); pulse = .8; flash('say', 'Boing!', 800); },
  pool({ pool }) {
    const p = S.POOLS[pool], b = run.ball;
    audio.play(p.ink ? 'ink' : p.rinse ? 'splash' : 'splat');
    if (p.rinse) post.wash(); else post.splat(p.color);
    if (!p.rinse) core.material.color.lerp(tint.setHex(p.color), .55); else core.material.color.copy(coreColor);
    burst(new THREE.Vector3(b.x, b.y - b.r * .6, b.z), 46, [p.color, p.color, 0xffffff], { speed: 9, size: .22, life: .9, vz: b.vz * .5 });
    flash('say', p.name, 1500);
  },
};

const tripShare = z => `${clamp(S.stepsAt(z) / S.END, 0, 1) * 100}%`;
function updateRoll(dt) {
  if (keys.ArrowLeft || keys.a) steer = 1; else if (keys.ArrowRight || keys.d) steer = -1; else if (!drag) steer = 0;
  const n = Math.ceil(dt * 120);
  for (let i = 0; i < n && !run.over; i++) run.step(dt / n, steer);
  for (const e of run.events.splice(0)) on[e.type](e);
  const b = run.ball, L = S.scaleAt(b.z), speed = Math.hypot(b.vx, b.vy, b.vz);
  if (save.tricks.length < 3 && (run.grind || run.hang > .25) && run.canTrick() && !act) flash('say', 'Swipe for a trick!', 700);
  else if (run.hang > S.BIG_AIR && !act) flash('say', `Big air! ${secs(run.hang)}`, 700);
  core.material.emissiveIntensity = run.tricks.sticky ? .35 + .15 * Math.sin(time * 12) : 0; // a trick leaves the goo glowing while it is extra sticky
  const { left, chain } = run.air;
  $('combo').classList.toggle('on', chain > 0);
  if (chain) { $('combo').firstChild.textContent = `Combo ${times(run.nextAir())}`; $('combo').lastChild.style.transform = `scaleX(${run.grind ? 1 : clamp(left / S.COMBO, 0, 1)})`; }
  if (speed > .3 * L) spin.premultiply(q.setFromAxisAngle(v3.set(b.vz, 0, -b.vx).normalize(), Math.min(15, speed / b.r) * (run.grind ? .3 : 1) * dt));
  const now = S.zoneAt(b.z);
  if (now > zone) { zone = now; flash('say', S.ZONES[zone].name, 2200); audio.play('zone'); burst(ballPos, 60, CONFETTI, { speed: 12, life: 1.4, vz: b.vz }); }
  if (GATES[gate]?.togo >= S.END - S.stepsAt(b.z)) {
    const { label, color } = GATES[gate++];
    flash('say', label, 1100); audio.play('gate', { pitch: gate }); pulse = .5;
    burst(ballPos, 50, [color, 0xffffff, 0xffd23f], { speed: 12, life: 1.2, vz: b.vz });
  }
  if (b.grounded && !run.grind && speed > 6 * L && Math.random() < dt * 40) burst(new THREE.Vector3(b.x, b.y - b.r * .9, b.z), 1, [run.pool ? S.POOLS[run.pool].color : 0xfff4e0], { speed: 2.5, size: .2, life: .5 });
  if (run.grind && b.grounded && Math.random() < dt * 60) burst(new THREE.Vector3(b.x, b.y - b.r, b.z), 3, [0xffd23f, 0xffffff, 0xff8a1f], { speed: 6, size: .13, life: .45, spread: .15, vz: b.vz * .5 });
  audio.roll({ speed: clamp(speed / L / 30, 0, 1), size: clamp(S.stepsAt(b.z) / 1800, 0, 1), surface: S.ZONES[zone].surface, air: !b.grounded, grind: b.grounded && run.grind?.time });
  $('meters').textContent = meters(run.distance);
  $('size').lastChild.textContent = girth(b.r); $('pay').lastChild.textContent = short(S.payout(run, bonus()));
  $('trip').lastChild.style.bottom = tripShare(b.z);
  if (run.over) bank();
  if (run.over === 'win') { setMode('win'); audio.roll({ speed: 0, size: 1, surface: 'space', air: true }); }
  else if (run.over) showResult();
}

// The finale: up the last ramp and off the end of the hill, into the big star frame. winning counts
// the flight from 0 to 1, then the star's moment.
const takeoff = new THREE.Vector3();
function updateWin(dt) {
  const b = run.ball, L = S.scaleAt(b.z), s = S.stepsAt(b.z), before = winning;
  if (!before) takeoff.copy(b);
  spin.premultiply(q.setFromAxisAngle(v3.set(1, 0, 0), dt * 12));
  if (s < S.END + S.JUMP - .5) {
    b.vz = clamp(b.vz, 16 * L, 30 * L); b.vx = 0; b.z += b.vz * dt;
    b.x = damp(b.x, S.place(s, 0)[0], 5, dt); b.y = S.groundAt(b.x, b.z) + b.r;
    return;
  }
  winning += dt / 2;
  if (!before) audio.play('launch');
  if (winning < 1) {
    b.x = takeoff.x + (finish.star.x - takeoff.x) * winning; b.z = takeoff.z + (finish.star.z - takeoff.z) * winning;
    b.y = takeoff.y + (finish.star.y - takeoff.y) * Math.sin(winning * Math.PI / 2);
    core.material.emissiveIntensity = winning;
    if (Math.random() < dt * 60) burst(ballPos, 3, [0xffffff, 0xffe45c, 0xffb3f0], { speed: 6, life: 1, spread: b.r / L });
  } else if (before < 1) {
    core.visible = false; stuck = [];
    audio.play('win'); flash('say', 'A star is born!', 3000); pulse = 1; shake = .6;
    burst(ballPos, 200, CONFETTI, { speed: 26, size: .4, life: 2.4, spread: 3 });
  }
  if (winning > 2.4) showResult();
}

function placeBall(dt) {
  const b = run.ball, L = S.scaleAt(b.z);
  if (mode === 'ready') {
    if (!drag) { pull = damp(pull, 0, 14, dt); aim = damp(aim, 0, 14, dt); }
    const back = pull * .62;
    b.x = -Math.sin(aim) * back; b.z = -.05 - Math.cos(aim) * back; b.y = S.groundAt(b.x, b.z) + b.r;
  }
  // Whatever pokes out underneath lifts the ball, so it lollops along when lumpy.
  let need = 0;
  for (const o of stuck) need = Math.max(need, -v3.copy(o.at).applyQuaternion(spin).y + o.reach * .55 - b.r);
  lift = damp(lift, b.grounded ? Math.min(need, b.r * .4) : 0, 18, dt);
  ballPos.set(b.x, b.y + lift, b.z);
  core.quaternion.copy(spin); core.scale.setScalar(b.r * .97);
  const done = act ? Math.min(1, (time - act.from) / act.long) : 1, peak = Math.sin(Math.PI * done), turn = THREE.MathUtils.smoothstep(done, 0, 1) * Math.PI * 2;
  if (done === 1) act = null;
  pose.position.copy(ballPos);
  if (act) { act.peak = peak; pose.scale.fromArray(act.size).subScalar(1).multiplyScalar(peak).addScalar(1); const [x, y, z] = act.spin; pose.rotation.set(x * turn, y * turn, z * turn); } else { pose.scale.setScalar(1); pose.rotation.set(0, 0, 0); }
  pose.updateMatrix();
  if (b.z < 5) sling.update(dt, b);

  guide.visible = mode === 'ready' && pull > .15;
  if (guide.visible) for (let i = 0; i < 14; i++) {
    const far = .25 + i * (.08 + .14 * pull), x = b.x + Math.sin(aim) * far, z = b.z + Math.cos(aim) * far;
    guide.setMatrixAt(i, m4.compose(v3.set(x, S.groundAt(x, z) + .008, z), q.identity(), size3.setScalar(.026 * (1 - i / 22))));
  }
  guide.instanceMatrix.needsUpdate = true;
  return L;
}

function drawThings(dt, L) {
  for (const id in kinds) kinds[id].count = 0;
  const horizon = run.ball.z + 74 * L;
  for (const cell of run.items.values()) for (const o of cell) {
    o.wobble = damp(o.wobble, 0, 3, dt);
    const pop = clamp((horizon - o.z) / (8 * L), 0, 1);           // things sprout as they come into view
    q.setFromAxisAngle(UP, o.yaw); if (o.wobble > .01) q.multiply(upright.setFromAxisAngle(v3.set(1, 0, 0), Math.sin(time * 26) * .18 * o.wobble));
    // Things you can hold bob eagerly as you come near. Things you can't stand firm.
    const near = o.z - run.ball.z < 16 * L && o.z > run.ball.z && run.holds(o), hop = near ? Math.abs(Math.sin(time * 9 + o.yaw * 5)) * .3 * o.r : 0;
    const grown = Math.max(.001, pop * (2 - pop));
    draw(o.item.id, m4.compose(v3.set(o.x, o.y + hop, o.z), q, size3.setScalar(o.r * grown)));
    if (o.tied && cell.includes(o.tied)) {   // the band stays up while both of its posts do
      const a = v3.set(o.x, o.y, o.z), across = look.copy(o.tied).sub(a), half = across.length() / 2;
      a.addScaledVector(across, .5).y += .62 * o.r * grown + hop;
      draw('strap', m4.compose(a, q.setFromUnitVectors(size3.set(1, 0, 0), across.normalize()), size3.setScalar(half * grown)));
    }
  }
  for (const o of run.loose) { o.yaw += o.spin * dt; draw(o.item.id, m4.compose(v3.set(o.x, o.y, o.z), q.setFromAxisAngle(v3.set(.7, .5, .5).normalize(), o.yaw), size3.setScalar(o.r * Math.min(1, o.life * 2)))); }
  stuck = stuck.filter(o => o.r > run.ball.r * .1);                 // too small to see any more
  const out = act ? act.out * act.peak : 0, ring = act ? act.ring * act.peak : 0;
  for (const o of stuck) {
    o.at.setLength(Math.max(o.at.length(), run.ball.r - o.reach * .25)); // ride up as the ball grows
    q.copy(spin).multiply(o.turn);
    v3.set(0, -o.r, 0).applyQuaternion(o.turn).add(o.at).applyQuaternion(spin).multiplyScalar(1 + out);
    if (ring) { const far = v3.length(); v3.y *= 1 - ring; v3.setLength(far); }
    draw(o.id, m4.compose(v3, q, size3.setScalar(o.r)).premultiply(pose.matrix));
  }
  for (const id in kinds) { const m = kinds[id]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.visible; }

  let n = 0;
  for (const p of bits) {
    p.age += dt; p.v.y -= p.g * dt; p.p.addScaledVector(p.v, dt); p.spin += dt * 9;
    bitMesh.setMatrixAt(n, m4.compose(p.p, q.setFromAxisAngle(v3.set(.6, .8, 0), p.spin), size3.setScalar(p.size * Math.max(0, 1 - p.age / p.life)))); bitMesh.setColorAt(n++, tint.setHex(p.color));
  }
  for (let i = bits.length; i--;) if (bits[i].age > bits[i].life) bits.splice(i, 1);
  bitMesh.count = n; bitMesh.instanceMatrix.needsUpdate = bitMesh.instanceColor.needsUpdate = true;
}

function moveCamera(dt, L) {
  const b = run.ball, speed = Math.hypot(b.vx, b.vz) / L, rolling = mode !== 'ready';
  const far = winning ? (14 + 12 * Math.min(1, winning)) * L : 5.2 * L + 4.2 * b.r + (rolling ? 0 : .3 - pull * .12), heading = run.over === 'win' ? Math.atan2(finish.star.x - takeoff.x, finish.star.z - takeoff.z) : rolling ? clamp(Math.atan2(b.vx, b.vz + L) * .45, -.5, .5) : aim; // aiming looks straight down the shot
  v3.set(-Math.sin(heading) * far, far * (rolling ? .5 : .55 - pull * .06), -Math.cos(heading) * far);
  if (camOffset.lengthSq()) camOffset.lerp(v3, 1 - Math.exp(-(rolling ? 4 : 14) * dt)); else camOffset.copy(v3);
  camera.position.copy(ballPos).add(camOffset);
  camera.position.y = Math.max(camera.position.y, S.groundAt(camera.position.x, camera.position.z) + 1.2 * L);
  shake = damp(shake, 0, 6, dt);
  if (!calm) camera.position.add(look.set(Math.sin(time * 61), Math.sin(time * 73), 0).multiplyScalar(shake * .35 * L));
  look.copy(ballPos).add(v3.set(Math.sin(heading) * 5 * L, mode === 'over' || mode === 'win' ? 0 : -.1 * L, Math.cos(heading) * 5 * L));
  camera.lookAt(look);
  if (!rolling) camera.rotateZ(aim * .16);  // lean into it
  camera.fov = damp(camera.fov, 60 + clamp(speed, 0, 40) * .45, 4, dt);
  camera.near = .25 * L; camera.far = 420 * L; camera.updateProjectionMatrix();

  sun.target.position.copy(ballPos).add(v3.set(0, 0, 9 * L)); sun.position.copy(sun.target.position).add(v3.set(16 * L, 34 * L, -12 * L));
  const c = sun.shadow.camera; c.left = c.bottom = -20 * L; c.right = c.top = 20 * L; c.near = 2 * L; c.far = 90 * L; c.updateProjectionMatrix();
  sun.shadow.normalBias = .04 * L;
}

// An arc over the ball with a dot that slides toward the side it is tipping to.
function showBalance() {
  const r = mode === 'roll' && run.grind;
  $('balance').classList.toggle('on', !!r);
  if (!r) return;
  camera.updateMatrixWorld();
  const at = v3.copy(ballPos).setY(ballPos.y + run.ball.r).project(camera);
  $('balance').style.transform = `translate(${(at.x + 1) / 2 * innerWidth}px,${(1 - at.y) / 2 * innerHeight - 4}px)`;
  $('balance').lastChild.setAttribute('transform', `rotate(${-73 * clamp(r.lean, -1, 1)})`);
  $('balance').classList.toggle('risky', Math.abs(r.lean) > S.CALM);
}

let sharpness = Math.min(devicePixelRatio, 2), pace = 16;
function resize() {
  renderer.setPixelRatio(sharpness); renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; post.resize();
}
addEventListener('resize', () => { drag = null; resize(); });

function frame(dt) {
  time += dt;
  if (mode === 'roll') updateRoll(dt); else run.queasy = damp(run.queasy, 0, 2, dt);
  if (mode === 'win') updateWin(dt);
  // The ink soaks in fast, stays while it lasts, and drains away again.
  const inky = run.ink > 0, wasInky = document.body.classList.contains('inky');
  run.ink -= dt; soak = clamp(soak + dt * (inky ? 2.4 : -1.6), 0, 1);
  if (inky !== wasInky) { document.body.classList.toggle('inky', inky); if (wasInky && mode === 'roll') { audio.play('color'); pulse = .5; } }
  document.body.classList.toggle('pulling', mode === 'ready' && pull > .05);
  if (time % .12 < dt) $('size').firstChild.style.transform = '';
  const L = placeBall(dt), b = run.ball, speed = mode === 'roll' ? Math.hypot(b.vx, b.vz) / L : 0;
  drawThings(dt, L); moveCamera(dt, L); showBalance();
  sun.color.copy(world.update(b.z, camera, time)); finish.update(b.z, camera, time, winning, save.stars);
  pulse = damp(pulse, 0, 7, dt);
  const queasy = run.queasy * (calm ? .2 : 1);
  post.update(dt, { queasy, speed: calm ? 0 : clamp((speed - 16) / 34, 0, 1), pulse, ink: soak, redraw: calm ? 0 : Math.floor(time * 8) % 64, exposure: S.ZONES[zone].surface === 'space' ? 1.9 : 1 });
  audio.music({ level: mode === 'roll' ? .35 + .65 * clamp(S.stepsAt(b.z) / 1200, 0, 1) : 0, mood: zone, queasy: run.queasy, ink: inky });
  post.render(scene, camera);
}

resize(); applyMute(); reset(); connectCloud().catch(() => {});
let last = 0;
renderer.setAnimationLoop(now => {
  const ms = Math.min(50, now - last); last = now;
  frame(ms / 1000);
  pace += (ms - pace) * .02;                       // a phone that can't keep up gets softer pixels instead of stutter
  if (pace > 21 && sharpness > 1) { sharpness = Math.max(1, sharpness - .25); pace = 16; resize(); }
});
$('load').style.opacity = 0; setTimeout(() => $('load').remove(), 500);
Object.assign(window, { game: { get run() { return run; }, get mode() { return mode; }, get save() { return save; }, frame, renderer } });
