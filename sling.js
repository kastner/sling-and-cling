// The launching slingshot: two posts and one long strap that goes right around the back of the
// ball. The strap is a chain of points (verlet) pulled tight by its links and kept outside the
// ball, so it stretches, slings, overshoots and flaps on its own.
import * as THREE from 'three';
import { groundAt } from './sim.js';

const N = 27, HALF = .27, TIE = .19, LINK = .64 / (N - 1), GRAVITY = 5, STEP = 1 / 120;

export function createSling(scene) {
  const wood = new THREE.MeshLambertMaterial({ color: 0xc47739, flatShading: true }), cap = new THREE.MeshLambertMaterial({ color: 0xff5a7d, flatShading: true });
  const rubber = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  const knots = [-.014, .014].map(y => ({ y, material: new THREE.MeshLambertMaterial({ flatShading: true }) }));
  const ties = [-1, 1].map(side => {
    const x = side * HALF, post = new THREE.Group();
    const add = (geometry, material) => { const m = new THREE.Mesh(geometry, material); m.castShadow = true; post.add(m); };
    add(new THREE.CylinderGeometry(.026, .042, .28, 8).translate(0, .11, 0), wood);
    add(new THREE.IcosahedronGeometry(.042, 1).translate(0, .265, 0), cap);
    for (const { y, material } of knots) add(new THREE.TorusGeometry(.031, .011, 5, 9).rotateX(Math.PI / 2).translate(0, TIE + y, 0), material);
    post.position.set(x, groundAt(x, 0), 0); post.rotation.z = -side * .1;
    scene.add(post);
    return new THREE.Vector3(x + side * .027, post.position.y + TIE, 0);
  });

  const points = Array.from({ length: N }, () => ({ at: new THREE.Vector3(), was: new THREE.Vector3() }));
  // Four corners per point make a chunky strap, widening into a darker pouch in the middle.
  const pouch = i => THREE.MathUtils.smoothstep(1 - Math.abs(i / (N - 1) * 2 - 1), .5, .85);
  const corners = new Float32Array(N * 12), index = [], shades = [], stripes = [];
  for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) {
    shades.push(...[1, 1, 1].map(c => c - .3 * pouch(i)));
    stripes.push(0, k < 2 ? 1 : 0);        // the colours run in stripes from the bottom edge to the top
    const a = i * 4 + k, b = i * 4 + (k + 1) % 4;
    if (i < N - 1) index.push(a, b, a + 4, b, b + 4, a + 4);
  }
  const geometry = new THREE.BufferGeometry().setIndex(index);
  geometry.setAttribute('position', new THREE.BufferAttribute(corners, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(stripes, 2));
  const strap = new THREE.Mesh(geometry, rubber); strap.castShadow = true; strap.frustumCulled = false;
  scene.add(strap);

  const v = new THREE.Vector3(), along = new THREE.Vector3(), up = new THREE.Vector3(), out = new THREE.Vector3();
  let owed = 0;
  function step(ball) {
    // The way the ball is being slung: from where it sits, through the middle of the posts.
    const gap = Math.hypot(ball.x, ball.z), sin = ball.z < 0 ? -ball.x / gap : 0, cos = ball.z < 0 ? -ball.z / gap : 1, reach = ball.r + .012;
    for (const p of points) {
      v.subVectors(p.at, p.was).multiplyScalar(.985).clampLength(0, .12);
      p.was.copy(p.at); p.at.add(v); p.at.y -= GRAVITY * STEP * STEP;
    }
    for (let pass = 0; pass < 14; pass++) {
      points[0].at.copy(ties[0]); points[N - 1].at.copy(ties[1]);
      for (let i = 1; i < N; i++) {
        const a = points[i - 1].at, b = points[i].at, length = v.subVectors(b, a).length();
        if (length > LINK) { v.multiplyScalar((length - LINK) / length / 2); a.add(v); b.sub(v); }
      }
      if (ball.z > .1) continue;           // the ball has flown, the strap flaps free
      for (const { at } of points) {       // always behind the ball, hugging its middle rather than slipping off
        const x = at.x - ball.x, z = at.z - ball.z, across = x * cos - z * sin, ahead = x * sin + z * cos;
        if (Math.abs(across) > reach) continue;
        const push = Math.max(0, ahead + Math.sqrt(reach * reach - across * across));
        if (push) { at.x -= push * sin; at.z -= push * cos; at.y += (ball.y - at.y) * .3; }
      }
    }
    for (const { at } of points) at.y = Math.max(at.y, groundAt(at.x, at.z) + .02);
  }

  return {
    // One colour, or several for stripes, bottom to top.
    setColors(colors) {
      rubber.map?.dispose();
      rubber.map = new THREE.DataTexture(new Uint8Array(colors.flatMap(c => [c >> 16, c >> 8 & 255, c & 255, 255])), 1, colors.length);
      rubber.map.colorSpace = THREE.SRGBColorSpace; rubber.map.needsUpdate = rubber.needsUpdate = true;
      knots[0].material.color.setHex(colors[0]); knots[1].material.color.setHex(colors.at(-1));
    },
    // Lay the strap in a U behind the ball.
    settle(ball) {
      points.forEach((p, i) => {
        const t = i / (N - 1) * 2 - 1, side = Math.max(0, Math.abs(t) * 1.6 - .6), a = Math.min(1, Math.abs(t) * 1.6) * Math.sign(t) * Math.PI / 2;
        p.at.set(ball.x + Math.sin(a) * ball.r * 1.2, ball.y, ball.z - Math.cos(a) * ball.r * 1.2).lerp(t < 0 ? ties[0] : ties[1], side);
        p.was.copy(p.at);
      });
    },
    update(dt, ball) {
      for (owed = Math.min(owed + dt, .05); owed >= STEP; owed -= STEP) step(ball);
      points.forEach(({ at }, i) => {
        along.subVectors(points[Math.min(N - 1, i + 1)].at, points[Math.max(0, i - 1)].at).normalize();
        out.crossVectors(along, v.set(0, 1, 0)).normalize(); up.crossVectors(out, along);
        const tall = .013 + .026 * pouch(i), thick = .008;
        [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(([h, w], k) => v.copy(at).addScaledVector(up, h * tall).addScaledVector(out, w * thick).toArray(corners, (i * 4 + k) * 3));
      });
      geometry.attributes.position.needsUpdate = true;
    },
  };
}
