// Synthesised WebAudio sound effects, continuous rolling rumble, and adaptive bossa music.

const PENTA = [0, 2, 4, 7, 9];
const KEYS = [60, 62, 65, 67, 64, 69, 63]; // C D F G E A Eb per mood 0..6
const MOOD_TONE = [1800, 2100, 1650, 2300, 1950, 1550, 2500];

const SURF = {
  cloth:  [340, 0.8, 0.28, 220, -2],  grass:  [920, 1.0, 0.34, 1400, 3],
  street: [560, 1.3, 0.42, 240, 4],   field:  [680, 0.9, 0.36, 420, 2],
  city:   [780, 1.4, 0.40, 520, 4],   sea:    [1100, 1.5, 0.34, 880, 3.5],
  space:  [460, 2.8, 0.32, 260, 6],
};

// 16-bar A+B lounge-bossa progression (root offset from key + chord intervals)
const CHORDS = [
  [0, [0, 4, 7, 11]], [0, [0, 4, 7, 11]], [9, [0, 3, 7, 10]], [9, [0, 3, 7, 10]],
  [2, [0, 3, 7, 10]], [2, [0, 3, 7, 10]], [7, [0, 4, 7, 10, 14]], [7, [0, 4, 7, 10, 14]],
  [5, [0, 4, 7, 11]], [5, [0, 4, 7, 11]], [5, [0, 3, 7, 10]], [5, [0, 3, 7, 10]],
  [4, [0, 3, 7, 10]], [9, [0, 4, 7, 10]], [2, [0, 3, 7, 10]], [7, [0, 4, 9, 10]],
];

// Original 16-bar vocal melody (128 eighth-note steps, 16 per row): null = rest, [semitones, steps]
const MEL = [
  [16,1],null,[14,1],[12,2],null,[11,1],[12,2],null,  null,[14,1],[16,1],[19,2],null,[16,2],null,null,
  [14,1],null,[12,1],[9,2],null,[12,1],[14,2],null,   null,[12,1],[11,1],[9,2],null,[11,1],null,null,
  [12,1],null,[14,1],[16,2],null,[14,1],[12,2],null,  null,[9,1],[11,1],[12,2],null,[14,2],null,null,
  [16,1],null,[14,1],[11,2],null,[12,1],[14,3],null,  null,null,[16,1],[14,1],null,[12,1],[14,1],null,
  [17,1],null,[16,1],[14,2],null,[17,1],[19,2],null,  null,[17,1],[16,1],[14,2],null,[12,2],null,null,
  [15,1],null,[14,1],[12,2],null,[15,1],[17,2],null,  null,[15,1],[14,1],[12,2],null,[14,1],null,null,
  [19,1],null,[16,1],[14,2],null,[12,1],[16,1],null,  [19,2],null,[16,1],[14,1],[13,2],null,[16,1],null,
  [14,1],null,[16,1],[17,2],null,[14,1],[16,1],null,  [19,2],null,[16,1],[14,2],null,[12,2],null,null,
];

const CLAVE = [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 0];
const KICK  = [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0];
const COMP  = [1, 0, 0, 1, 0, 0, 1, 0];

// Data-driven SFX recipes: ['t', wave, f0, f1, dur, vol, dt] | ['n', f0, f1, q, type, dur, vol, dt] | ['m', seq, wave, dur, vol, step, dt, abs?]
const RECIPES = {
  launch:  [['t','triangle',115,390,.11,.36,0], ['t','sine',390,175,.18,.28,.08], ['n',320,1900,1.4,'bandpass',.32,.30,.02]],
  bigpick: [['t','sine',145,58,.18,.42,0], ['m',[12,16,19,23,26],'triangle',.24,.22,.055,.02], ['m',[24,28,31],'sine',.30,.14,.06,.12]],
  smash:   [['t','sine',130,36,.20,.45,0], ['n',2200,480,1.1,'bandpass',.28,.42,0], ['n',900,220,.8,'lowpass',.18,.36,.02]],
  splat:   [['n',1850,240,4.5,'bandpass',.22,.40,0], ['t','sine',380,130,.09,.28,0], ['t','sine',190,310,.08,.18,.07]],
  splash:  [['t','sine',270,105,.11,.24,0], ['n',1200,3200,1.3,'bandpass',.38,.32,0], ['n',2400,750,1,'bandpass',.32,.24,.06], ['t','sine',520,780,.06,.12,.12]],
  boing:   [['t','sawtooth',135,490,.14,.24,0], ['t','triangle',490,280,.14,.22,.12], ['t','triangle',280,380,.14,.16,.24]],
  clank:   [['t','square',1240,1190,.07,.09,0], ['t','triangle',2490,2440,.26,.16,0], ['t','triangle',3730,3700,.16,.08,0], ['n',5200,2600,3,'bandpass',.06,.30,0]],
  coin:    [['m',[83],'sine',.10,.26,0,0,1], ['m',[88],'sine',.22,.28,0,.065,1], ['m',[95],'triangle',.18,.10,0,.065,1]],
  buy:     [['n',3600,1600,2.5,'bandpass',.06,.24,0], ['t','sine',1568,1568,.36,.24,.055], ['t','sine',2350,2350,.28,.16,.055], ['t','sine',3136,3136,.22,.11,.055]],
  denied:  [['t','triangle',220,210,.10,.26,0], ['t','triangle',175,162,.14,.28,.10]],
  record:  [['m',[12,16,19,24,28],'triangle',.20,.24,.085,0], ['m',[19,24,28],'sine',.38,.14,.02,.34]],
  ink:     [['n',700,4200,3,'bandpass',.09,.50,0], ['n',4200,500,3,'bandpass',.13,.50,.09], ['n',600,3600,3,'bandpass',.08,.44,.22], ['t','sawtooth',520,70,.30,.16,.02]],
  color:   [['n',500,5200,1.2,'bandpass',.42,.24,0], ['m',[12,14,16,19,21,24,28,31],'triangle',.26,.17,.045,.05], ['m',[24,28,31,36],'sine',.42,.10,.07,.30]],
  zone:    [['m',[0,4,7,11],'sine',.72,.13,.02,0], ['m',[12,16,19,21,24,28],'triangle',.24,.18,.075,.08]],
  end:     [['m',[0,-1,-2],'triangle',.24,.28,.26,0], ['n',950,240,1.8,'bandpass',.50,.14,.78]],
  win: [
    ['m',[0,4,7,11,12,16,19,23,24],'sine',.45,.15,.09,0], ['n',600,3400,1.5,'bandpass',1.1,.10,.1],
    ['m',[12,16,19,24,null,21,24,28],'triangle',.38,.22,.22,.85],
    ['m',[0,4,7,12,null,9,12,16],'sine',.40,.12,.22,.85],
    ['m',[0,7,12,16,19,26],'sine',1.85,.11,0,2.38], ['m',[36,31,28,31,36,40],'sine',.48,.11,.18,2.65],
  ],
};

const midi = m => 440 * 2 ** ((m - 69) / 12);

let ctx, master, sfxBus, musicBus, musicLP, vocalIn, noiseBuf;
let rollLP, rollPK, rollGain, hornHP, hornLP, crackle;
let muted = false, voices = 0, lastStretch = -1, lastPick = -1;
const mState = { level: 0, queasy: 0, ink: false };
let curKey = 60, stepIdx = 0, nextStep = 0;
let away = false, stuck = 0, lastClock = -1; // see the end of this file

function initGraph() {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  ctx?.close().catch(() => {});
  ctx = new AC();
  voices = stuck = 0; lastStretch = lastPick = lastClock = -1; away = false; // a new context starts its clock again
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 1;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10; comp.knee.value = 12; comp.ratio.value = 6;
  comp.attack.value = 0.004; comp.release.value = 0.12;
  // Everything passes through the gramophone horn, which is wide open unless there is ink about
  hornHP = ctx.createBiquadFilter(); hornHP.type = 'highpass'; hornHP.frequency.value = 10;
  hornLP = ctx.createBiquadFilter(); hornLP.type = 'lowpass'; hornLP.frequency.value = 20000;
  comp.connect(hornHP).connect(hornLP).connect(master).connect(ctx.destination);

  sfxBus = ctx.createGain(); sfxBus.gain.value = 0.85; sfxBus.connect(comp);
  musicBus = ctx.createGain(); musicBus.gain.value = 0.30;
  musicLP = ctx.createBiquadFilter(); musicLP.type = 'lowpass'; musicLP.frequency.value = 2600;
  musicLP.connect(musicBus).connect(comp);

  // Shared two-formant vocal bus ("na-na" vowel resonance)
  vocalIn = ctx.createGain();
  for (const [f, q, g] of [[760, 4.2, 0.85], [1480, 5.5, 0.55]]) {
    const bp = ctx.createBiquadFilter(), gn = ctx.createGain();
    bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; gn.gain.value = g;
    vocalIn.connect(bp).connect(gn).connect(musicLP);
  }

  const len = Math.floor(ctx.sampleRate * 2);
  noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

  // Continuous rolling rumble chain
  const rSrc = ctx.createBufferSource();
  rSrc.buffer = noiseBuf; rSrc.loop = true;
  rollLP = ctx.createBiquadFilter(); rollLP.type = 'lowpass'; rollLP.frequency.value = 500;
  rollPK = ctx.createBiquadFilter(); rollPK.type = 'peaking'; rollPK.frequency.value = 300; rollPK.Q.value = 1.4;
  rollGain = ctx.createGain(); rollGain.gain.value = 0;
  rSrc.connect(rollLP).connect(rollPK).connect(rollGain).connect(comp);
  rSrc.start();

  // The crackle of an old record: a faint hiss with a few pops in it, going round and round
  const dust = ctx.createBufferSource();
  dust.buffer = ctx.createBuffer(1, len, ctx.sampleRate); dust.loop = true;
  const groove = dust.buffer.getChannelData(0);
  for (let i = 0; i < len; i++) groove[i] = d[i] * .035;
  for (let i = 0; i < 26; i++) { const at = Math.floor(Math.random() * (len - 200)), loud = .2 + .8 * Math.random() ** 3; for (let k = 0; k < 90; k++) groove[at + k] += d[k] * loud * Math.exp(-k / 16); }
  crackle = ctx.createGain(); crackle.gain.value = 0;
  dust.connect(crackle).connect(comp); dust.start();

  // iOS silent unlock pulse
  const sil = ctx.createBufferSource();
  sil.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
  sil.connect(ctx.destination);
  sil.start();

  nextStep = ctx.currentTime + 0.06;
}

function track(node, end) {
  const home = ctx;
  voices++;
  node.onended = () => { if (home === ctx) voices--; };
  node.stop(end);
}

function tone(type, f0, f1, dur, vol, t0, bus = sfxBus, det0 = 0, det1 = det0, glideDur = dur) {
  if (voices >= (bus === sfxBus ? 64 : 22) || vol <= 0.001) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(20, f0), t0);
  if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + glideDur);
  if (det0 || det1) {
    o.detune.setValueAtTime(det0, t0);
    if (det1 !== det0) o.detune.linearRampToValueAtTime(det1, t0 + dur);
  }
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.012, dur * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(bus);
  o.start(t0);
  track(o, t0 + dur + 0.02);
}

function noise(dur, f0, f1, q, ftype, vol, t0, bus = sfxBus) {
  if (voices >= (bus === sfxBus ? 64 : 22) || vol <= 0.001) return;
  const s = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noiseBuf; s.loop = true;
  flt.type = ftype; flt.Q.value = q;
  flt.frequency.setValueAtTime(Math.max(40, f0), t0);
  if (f1 && f1 !== f0) flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + Math.min(0.008, dur * 0.2));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(flt).connect(g).connect(bus);
  s.start(t0, Math.random() * 1.5);
  track(s, t0 + dur + 0.02);
}

function playRecipe(list, t, v) {
  for (const r of list) {
    if (r[0] === 't') tone(r[1], r[2], r[3], r[4], r[5] * v, t + r[6]);
    else if (r[0] === 'n') noise(r[5], r[1], r[2], r[3], r[4], r[6] * v, t + r[7]);
    else r[1].forEach((n, i) => {
      if (n == null) return;
      const f = midi((r[7] ? 0 : curKey) + n);
      tone(r[2], f, f, r[3], r[4] * v, t + r[6] + i * r[5]);
    });
  }
}

const DYNAMIC = {
  stretch(t, _s, p, v) {
    if (t - lastStretch < 0.045) return;
    lastStretch = t;
    const f = 170 + p * 340;
    tone('triangle', f, f * 1.16, 0.06, 0.28 * v, t);
    noise(0.05, f * 2.2, f * 2.8, 5, 'bandpass', 0.14 * v, t);
  },
  pick(t, s, p, v) {
    if (t - lastPick < 0.045) return;
    lastPick = t;
    const step = Math.min(14, p);
    const oct = s < 0.35 ? 12 : s > 0.72 ? -12 : 0;
    const f = midi(curKey + oct + Math.floor(step / 5) * 12 + PENTA[step % 5]);
    const dur = 0.075 + s * 0.095;
    tone('sine', f * (0.86 + s * 0.38), f * (1.02 - s * 0.14), dur, (0.42 - s * 0.04) * v, t);
    tone('triangle', f * 2, f * 1.98, dur * 0.55, 0.12 * (1 - s * 0.6) * v, t);
    if (s > 0.45) tone('sine', 120, 62, 0.09, 0.26 * s * v, t);
  },
  bump(t, s, _p, v) {
    tone('sine', 180 - s * 40, 68, 0.13, 0.38 * v, t);
    tone('triangle', 140, 225, 0.09, 0.20 * v, t + 0.03);
    tone('triangle', 225, 155, 0.14, 0.16 * v, t + 0.11);
  },
  land(t, s, _p, v) {
    const dur = 0.14 + s * 0.18;
    tone('sine', 115 - s * 42, 38 - s * 10, dur, (0.34 + s * 0.22) * v, t);
    noise(dur * 0.75, 380 - s * 150, 90, 0.9, 'lowpass', (0.20 + s * 0.22) * v, t);
  },
  air(t, s, _p, v) {                       // whoosh up off the lip
    noise(0.34 + s * 0.3, 420, 2600, 1.6, 'bandpass', (0.22 + s * 0.2) * v, t);
    tone('sine', 260, 620 + s * 300, 0.26 + s * 0.2, 0.18 * v, t);
  },
  gate(t, _s, p, v) {                      // a chime that climbs with each gate
    [0, 4, 7].forEach((n, i) => { const f = midi(curKey + 5 + 2 * p + n); tone('triangle', f, f, 0.45, 0.26 * v, t + i * 0.07); });
  },
  end(t, _s, _p, v) {
    playRecipe(RECIPES.end, t, v);
    tone('triangle', midi(curKey - 3), midi(curKey - 5.2), 0.56, 0.28 * v, t + 0.78);
  },
};

function tickMusic() {
  if (!ctx || muted || ctx.state !== 'running') return;
  const now = ctx.currentTime;
  if (nextStep < now - 0.15) nextStep = now + 0.05; // survive hidden tab without note bursts
  const stepDur = 60 / 118 / 2;
  while (nextStep < now + 0.14) {
    (mState.ink ? schedulePiano : scheduleStep)(stepIdx, nextStep, stepDur);
    nextStep += stepDur + mState.queasy * Math.sin(stepIdx * 0.7) * 0.018;
    stepIdx = (stepIdx + 1) & 127;
  }
}

function scheduleStep(idx, t, stepDur) {
  const lv = mState.level, q = mState.queasy;
  const bar = idx >> 3, beat = idx & 7, s16 = idx & 15;
  const [root, ivs] = CHORDS[bar];
  const w0 = q * (Math.sin(t * 2.1) * 58 + Math.sin(t * 3.5) * 28);
  const w1 = q * (Math.sin((t + 0.35) * 2.1) * 58 + Math.sin((t + 0.35) * 3.5) * 28);

  if (COMP[beat] && (lv > 0.12 || beat === 0 || beat === 6)) {
    const vol = (0.065 + lv * 0.035) * (beat === 0 ? 1.1 : 0.82);
    for (let i = 0; i < Math.min(4, ivs.length); i++) {
      const f = midi(curKey + root + ivs[i]);
      tone('sine', f, f, stepDur * 2.3, vol, t, musicLP, w0, w1);
      tone('triangle', f * 2, f * 2, stepDur * 0.65, vol * 0.22, t, musicLP, w0, w1);
    }
  }
  if (beat === 0 || (lv > 0.15 && (beat === 3 || beat === 4 || beat === 7))) {
    const f = midi(curKey - 12 + root + (beat === 4 || beat === 7 ? 7 : 0));
    tone('triangle', f, f * 0.996, stepDur * 1.35, 0.18 + lv * 0.10, t, musicLP, w0, w1);
  }
  if (lv > 0.15) {
    const pv = Math.min(1, (lv - 0.15) / 0.45);
    if (KICK[s16]) tone('sine', 105, 46, 0.12, 0.26 * pv, t, musicBus);
    if (CLAVE[s16]) tone('sine', 1650, 1520, 0.035, 0.08 * pv, t, musicBus);
    noise(0.032, 6500, 5200, 1.4, 'highpass', (beat & 1 ? 0.032 : 0.055) * pv, t, musicBus);
  }
  const note = MEL[idx];
  if (lv > 0.35 && note) {
    const f = midi(curKey + note[0]);
    tone('sawtooth', f * 0.94, f, note[1] * stepDur * 0.92, 0.22 * Math.min(1, (lv - 0.35) / 0.45), t, vocalIn, w0, w1, 0.035);
  }
  if (lv > 0.65 && (beat === 2 || beat === 6)) {
    const f = midi(curKey + 24 + root + ivs[(bar + beat) % ivs.length]);
    tone('sine', f, f, stepDur * 0.9, 0.055 * (lv - 0.65) / 0.35, t, musicLP, w0, w1);
  }
}

// In the ink the same tune, at the same place in the bar, goes to a silent movie pianist: striding left
// hand, melody in ringing octaves on a piano that has not been tuned for years.
function schedulePiano(idx, t, stepDur) {
  const [root, ivs] = CHORDS[idx >> 3], beat = idx & 7, wow = 16 * Math.sin(t * 3.4), swing = t + (beat & 1) * stepDur * .16;
  const key = (note, dur, vol, at) => { for (const [type, off] of [['triangle', -9], ['square', 11]]) tone(type, midi(note), 0, dur, type === 'square' ? vol * .14 : vol * .62, at, musicBus, wow + off); };
  if (beat & 1) for (const iv of ivs.slice(1, 4)) key(curKey + root % 12 - (root > 6 ? 12 : 0) + (iv === 11 ? 9 : iv), stepDur * .55, .17, swing);
  else key(curKey - 12 + root + (beat & 2 ? -5 : 0), stepDur * 1.1, .62, t);
  const note = MEL[idx];
  if (note) {
    key(curKey + note[0], stepDur * (.7 + note[1] * .4), .46, swing);
    key(curKey + 12 + note[0], stepDur * .6, .24, swing + stepDur * .5);  // the octave above answers half a step later
  } else if (beat & 1) key(curKey + 12 + root % 12 + ivs[(idx >> 1) % 3], stepDur * .4, .16, swing); // and a trill fills the rests
}

export const audio = {
  setMuted(flag) {
    muted = !!flag;
    if (master) master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.015);
  },
  play(name, { size = 0.5, pitch = 0, gain = 1 } = {}) {
    if (!ctx || muted || stuck > 1) return;  // sounds sent to a stuck context would all go off at once later
    if (DYNAMIC[name]) DYNAMIC[name](ctx.currentTime, size, pitch, gain);
    else playRecipe(RECIPES[name], ctx.currentTime, gain);
  },
  roll({ speed, size, surface, air, grind }) {   // grind: seconds on a ledge so far, for a scrape that climbs
    if (!ctx) return;
    const now = ctx.currentTime, [f, q, g, pkF, pkG] = SURF[surface], scale = 1.35 - size * 0.8;
    const set = (param, value) => param.setTargetAtTime(value, now, 0.045);
    set(rollLP.frequency, grind ? 5200 : f * scale * (0.65 + speed * 0.65));
    set(rollLP.Q, grind ? 0.8 : q);
    set(rollPK.frequency, grind ? 1500 + 700 * Math.min(2, grind) + 500 * speed : pkF * scale);
    set(rollPK.Q, grind ? 5 : 1.4);
    set(rollPK.gain, grind ? 20 : pkG);
    set(rollGain.gain, grind ? 0.035 : air ? 0 : g * speed * 0.55); // sits under the music
  },
  music({ level, mood, queasy, ink }) {
    if (!ctx) return;
    Object.assign(mState, { level, queasy, ink });
    hornHP.frequency.setTargetAtTime(ink ? 220 : 10, ctx.currentTime, .07);
    hornLP.frequency.setTargetAtTime(ink ? 3400 : 20000, ctx.currentTime, .07);
    crackle.gain.setTargetAtTime(ink ? .55 : 0, ctx.currentTime, .07);
    curKey = KEYS[mood];
    const now = ctx.currentTime;
    musicLP.frequency.setTargetAtTime(MOOD_TONE[mood] + level * 1400 + queasy * Math.sin(now * 2.4) * 650, now, 0.08);
  },
};

// Phones take the sound away when you leave the page, and often hand back a context that says it
// is running but is frozen or silent. So keep asking for it back, and at the first tap after
// coming back start fresh with a new one. Only the end of a touch counts as a tap.
const revive = () => ctx.resume().catch(() => {});
function tapped() {
  if (!ctx || away || stuck > 1) initGraph();
  if (ctx.state !== 'running') revive();
}
for (const type of ['pointerup', 'touchend', 'mousedown', 'keydown']) addEventListener(type, tapped, true);
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) { away = true; ctx.suspend().catch(() => {}); } else revive();
});
setInterval(tickMusic, 40);
setInterval(() => {
  if (!ctx || document.hidden) return;
  stuck = ctx.currentTime === lastClock ? stuck + 1 : 0;
  lastClock = ctx.currentTime;
  if (stuck) revive();
}, 400);
