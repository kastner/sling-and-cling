// The home stretch: gates that count down to the finish line, a last ramp, and the star it all leads to.
import * as THREE from 'three';
import { END, JUMP, LIP, ZONE_LENGTH, groundAt, place, scaleAt, stepsAt, zAt } from './sim.js';
import { chevrons, drape } from './world.js';

export const GATES = [
  { togo: 160, label: 'Final stretch!', color: 0xc77dff }, { togo: 120, label: '3', color: 0x4fa8ff }, { togo: 80, label: '2', color: 0x3ddc97 },
  { togo: 40, label: '1', color: 0xff8a1f }, { togo: 0, label: 'Finish', color: 0xff2f4f },
];
const VIEW = 100; // the star is drawn at most this far off, shrunk to match, so fogged hills never hide it

function canvasTexture(w, h, draw) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
  const t = new THREE.CanvasTexture(canvas); t.colorSpace = THREE.SRGBColorSpace;
  draw(canvas.getContext('2d'));
  return t;
}
const checkers = (c, x, y, w, h, d) => { for (let i = 0; i < w / d; i++) for (let j = 0; j < h / d; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#38194f'; c.fillRect(x + i * d, y + j * d, d, d); } };

function banner({ label, color }) {
  const t = canvasTexture(1024, 256, c => document.fonts.load('150px "Lilita One"').catch(() => {}).then(() => {
    c.fillStyle = `#${color.toString(16).padStart(6, '0')}`; c.fillRect(0, 0, 1024, 256);
    checkers(c, 0, 0, 1024, 32, 16); checkers(c, 0, 224, 1024, 32, 16);
    c.font = `${label.length > 8 ? 130 : 170}px "Lilita One", Impact, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = 26; c.strokeStyle = '#38194f'; c.strokeText(label, 512, 134); c.fillStyle = '#fff'; c.fillText(label, 512, 134);
    t.needsUpdate = true;
  }));
  return t;
}

function starShape(outer, inner) {
  const points = r => [...Array(10)].map((_, i) => { const a = i * Math.PI / 5, d = r * (i % 2 ? .55 : 1); return new THREE.Vector2(Math.sin(a) * d, Math.cos(a) * d); });
  const shape = new THREE.Shape(points(outer));
  if (inner) shape.holes.push(new THREE.Path(points(inner)));
  return new THREE.ExtrudeGeometry(shape, { depth: 1.6, bevelSize: .3, bevelThickness: .3, bevelSegments: 1 }).translate(0, 0, -.8);
}

export function createFinish(scene) {
  const all = new THREE.Group(), end = zAt(END), scale = scaleAt(end);
  const lambert = options => new THREE.MeshLambertMaterial(options);
  for (const g of GATES) {
    const [x, z] = place(END - g.togo, 0), gate = new THREE.Group(), color = lambert({ color: g.color }), white = lambert({ color: 0xffffff });
    const add = (w, h, d, px, py, material) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material); m.position.set(px, py, 0); gate.add(m); };
    for (const side of [-1, 1]) for (let i = 0; i < 6; i++) add(1.6, 2.4, 1.6, side * (LIP + 1.6), 1.2 + 2.4 * i, i % 2 ? white : color);
    add(2 * LIP + 5, 1, 1.2, 0, 14.6, color);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.5), new THREE.MeshBasicMaterial({ map: banner(g) }));
    sign.position.set(0, 14.4, -.7); sign.rotation.y = Math.PI; gate.add(sign);
    gate.position.set(x, groundAt(x, z), z); gate.scale.setScalar(scaleAt(z));
    all.add(gate);
  }
  const line = canvasTexture(256, 64, c => checkers(c, 0, 0, 256, 64, 16)), arrows = chevrons(); arrows.repeat.set(3, 4);
  const lay = (from, length, map) => {
    const m = new THREE.Mesh(drape(18, 14, (i, j) => [from + j / 14 * length, (i / 9 - 1) * (LIP - 2.4), .06], end, true), lambert({ map, side: THREE.DoubleSide }));
    m.position.set(0, groundAt(0, end), end); all.add(m);
  };
  lay(END - 3, 3, line); lay(END, JUMP * .99, arrows);

  const [sx, sz] = place(END + JUMP + 26, 0), star = new THREE.Vector3(sx, groundAt(...place(END + JUMP - .5, 0)) + 24 * scale, sz);
  const gold = new THREE.MeshPhongMaterial({ color: 0xffd23f, emissive: 0xffa800, emissiveIntensity: .55, flatShading: true, fog: false });
  const frame = new THREE.Mesh(starShape(9, 6.8), gold), heart = new THREE.Mesh(starShape(6.6), gold), prize = new THREE.Group().add(frame, heart);
  // Every star made so far hangs in the sky, wherever you are.
  const tiny = starShape(6).scale(.022, .022, .01), glow = new THREE.MeshBasicMaterial({ color: 0xffd23f, fog: false }), made = new THREE.Group();
  for (let i = 0; i < 15; i++) {
    const m = new THREE.Mesh(tiny, glow), turn = Math.PI + (i % 2 ? 1 : -1) * (.04 + .022 * i), high = -.12 + .02 * (i * 2 % 5); // just over the downhill horizon
    m.position.set(-Math.sin(turn) * 10, high * 10, -Math.cos(turn) * 10); m.rotation.z = i; made.add(m);
  }
  scene.add(all, prize, made);

  return {
    star,
    // glory: 0 to 1 while the ball flies to the star, more once it is in.
    update(z, camera, time, glory, stars) {
      const togo = END - stepsAt(z);
      all.visible = togo < 300; prize.visible = togo < ZONE_LENGTH;
      made.position.copy(camera.position); made.scale.setScalar(9 * scaleAt(z));
      made.children.forEach((m, i) => { m.visible = i < stars; m.scale.setScalar(1 + .15 * Math.sin(time * 2 + i * 2)); });
      const away = star.distanceTo(camera.position), near = Math.min(1, VIEW * scaleAt(z) / away);
      prize.position.lerpVectors(camera.position, star, near);
      prize.scale.setScalar(scale * near * (1 + .04 * Math.sin(time * 4)));
      const grown = Math.min(1, Math.max(0, glory - 1) * 4);
      heart.visible = grown > 0; heart.scale.setScalar(grown || 1);
      prize.rotation.set(0, glory > 1 ? Math.sin(time * 2) * .5 : 0, Math.sin(time * 1.3) * .12);
    },
  };
}
