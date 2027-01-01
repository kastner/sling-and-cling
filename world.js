// The hill, its landmarks and the sky. Everything is laid out in the track coordinates of sim.js.
import * as THREE from 'three';
import { LIP, RAIL, ZONES, ZONE_LENGTH, POOLS, bank, rails, featureAt, featureIndex, groundAt, place, scaleAt, stepsAt, zAt, zoneAt } from './sim.js';
import { buildModel } from './models.js';

const { clamp } = THREE.MathUtils, CHUNK = 12, BEHIND = 2, AHEAD = 11, TILE = 16;
const LOOK = [ // sky top, horizon (also the fog), sunlight, stars showing
  [0x3fa9f5, 0xd8f3ff, 0xfff3dd, 0], [0x4cc3e8, 0xe9ffd9, 0xfff6cf, 0], [0x5b8df0, 0xffe3ee, 0xfff0e0, 0], [0xff9a5c, 0xffe9a8, 0xffe2b0, 0],
  [0x7a5be0, 0xffc2d9, 0xffdcd0, .15], [0x1f9fc4, 0xc9fff2, 0xffffff, 0], [0x1c1147, 0x8b4fc9, 0xf3dcff, 1],
].map(([top, horizon, sun, stars]) => ({ top: new THREE.Color(top), horizon: new THREE.Color(horizon), sun: new THREE.Color(sun), stars }));

// Ground paintings, one per area: a 16 by 16 step tile, 64 pixels to the step. The outermost
// column of pixels carries on over the banks on both sides.
const PX = 64, SIZE = TILE * PX;
const paint = {
  cloth(c, rect) {
    rect('#fff6ec', 0, 0, 16, 16);
    c.globalAlpha = .55;
    for (let i = 0; i < 16; i += 2) { rect('#f0415c', i, 0, 1, 16); rect('#f0415c', 0, i, 16, 1); }
    c.globalAlpha = 1;
    for (const x of [0, 15.2]) rect('#7bcf52', x, 0, .8, 16);
    for (let y = 0; y < 16; y += .5) { rect('#fff6ec', .8, y, .3, .25); rect('#fff6ec', 14.9, y, .3, .25); }
  },
  grass(c, rect, dots) {
    for (let y = 0; y < 16; y += 4) { rect('#8bdc5a', 0, y, 16, 2); rect('#7bcf4c', 0, y + 2, 16, 2); }
    dots(['#6abf3f', '#a5ec74'], 260, .07, .16);
    dots(['#ffffff', '#ffd84d', '#ff9ecb'], 46, .09, .09);
    for (const x of [0, 15.4]) rect('#5fb845', x, 0, .6, 16);
  },
  street(c, rect) {
    rect('#8f8aa8', 0, 0, 16, 16);
    for (const x of [0, 13.2]) { rect('#f1e6d8', x, 0, 2.8, 16); for (let y = 0; y < 16; y += 2) rect('#dccdbd', x, y, 2.8, .07); }
    for (const x of [2.8, 12.95]) for (let y = 0; y < 16; y += 2) { rect('#ff5a4e', x, y, .25, 1); rect('#ffffff', x, y + 1, .25, 1); }
    for (let y = 0; y < 16; y += 4) rect('#ffd23f', 7.85, y, .3, 2.2);
    for (let x = 3.6; x < 12.6; x += 1.4) rect('#f7f4ff', x, 12.6, .8, 2);
    for (const x of [0, 15.5]) rect('#74cf6b', x, 0, .5, 16);
  },
  field(c, rect) {
    const crops = ['#f3c84b', '#a4d65e', '#e8a33d', '#7cc36a'];
    for (let y = 0; y < 16; y += 8) for (let x = 0; x < 16; x += 8) {
      const k = (x / 8 + y / 4) % 4;
      rect(crops[k], x, y, 8, 8); c.globalAlpha = .3;
      for (let i = .3; i < 8; i++) k % 2 ? rect('#6b8f2a', x, y + i, 8, .4) : rect('#a86a1c', x + i, y, .4, 8);
      c.globalAlpha = 1;
    }
    rect('#d9a066', 6.6, 0, 2.8, 16); rect('#c48a52', 7.1, 0, .35, 16); rect('#c48a52', 8.6, 0, .35, 16);
    for (const x of [0, 15.5]) rect('#8ccb5e', x, 0, .5, 16);
  },
  city(c, rect) {
    rect('#77729a', 0, 0, 16, 16);
    const roofs = ['#ffd6a5', '#ff9aa2', '#b5ead7', '#a0c4ff', '#fdffb6', '#ffc6ff'];
    for (let y = 0, k = 0; y < 16; y += 4) for (let x = 0; x < 16; x += 4, k += 5) {
      rect('#e9e3f2', x + .35, y + .35, 3.3, 3.3); rect(roofs[k % 6], x + .6, y + .6, 1.3, 2.8); rect(roofs[(k + 2) % 6], x + 2.1, y + .6, 1.3, 1.3); rect('#86d47a', x + 2.1, y + 2.1, 1.3, 1.3);
    }
    for (let y = 0; y < 16; y += 1) for (let x = 0; x < 16; x += 4) rect('#ffe680', x - .05, y, .1, .5);
    for (const x of [0, 15.7]) rect('#b9a8dc', x, 0, .3, 16);
  },
  sea(c, rect) {
    rect('#27b8cf', 0, 0, 16, 16);
    c.lineWidth = 10; c.lineCap = 'round';
    for (let y = 0; y < 16; y += 1) for (let x = (y % 2) * 1; x < 16; x += 2) {
      c.strokeStyle = (x + y) % 3 ? '#5fdbe0' : '#eafffb';
      c.beginPath(); c.arc((x + 1) * PX, (y + .7) * PX, .42 * PX, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
    }
    for (const x of [0, 14.9]) rect('#ffe3a3', x, 0, 1.1, 16);
  },
  space(c, rect, dots) {
    rect('#3a2380', 0, 0, 16, 16);
    c.globalAlpha = .5; dots(['#5b36b5', '#7a3fc4', '#2d1a66'], 60, .5, 1.4); c.globalAlpha = 1;
    dots(['#ffffff', '#ffe28a', '#9ff3ff'], 150, .04, .1);
    ['#ff5d73', '#ffa24d', '#ffe35c', '#6fe07a', '#55b8ff', '#a77bff'].forEach((k, i) => { rect(k, .4 + i * .3, 0, .3, 16); rect(k, 15.3 - i * .3, 0, .3, 16); });
    for (const x of [0, 15.6]) rect('#4b2f99', x, 0, .4, 16);
  },
};
function groundTexture(surface) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE;
  const c = canvas.getContext('2d');
  const rect = (color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x * PX, y * PX, w * PX, h * PX); };
  const dots = (colors, n, lo, hi) => { for (let i = 0; i < n; i++) { const d = lo + Math.random() * (hi - lo); rect(colors[i % colors.length], d + Math.random() * (TILE - 3 * d), d + Math.random() * (TILE - 3 * d), d * 1.6, d * 1.6); } };
  paint[surface](c, rect, dots);
  const t = new THREE.CanvasTexture(canvas);
  t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

// A sheet laid over the ground: at(i, j) gives steps along, steps across, and lift off the ground.
export function drape(cols, rows, at, z0, fitted) {
  const pos = [], uv = [], index = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const [s, x, lift] = at(i, j), [wx, wz] = place(s, x);
    pos.push(wx, groundAt(wx, wz) - groundAt(0, z0) + lift * scaleAt(wz), wz - z0);
    uv.push(...fitted ? [i / cols, j / rows] : [x / TILE + .5, s / TILE]);
    if (i < cols && j < rows) { const a = j * (cols + 1) + i, b = a + cols + 1; index.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
const COLUMNS = [-70, -45, -30, -20, -14, -11, -LIP, -9, -8, -7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, LIP, 11, 14, 20, 30, 45, 70];

export function chevrons(back = '#ffd23f', front = '#ff7a3d', repeat = 3) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
  const c = canvas.getContext('2d');
  c.fillStyle = back; c.fillRect(0, 0, 64, 64); c.fillStyle = front;
  c.beginPath(); c.moveTo(0, 64); c.lineTo(32, 32); c.lineTo(64, 64); c.lineTo(64, 32); c.lineTo(32, 0); c.lineTo(0, 32); c.fill();
  const t = new THREE.CanvasTexture(canvas); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.repeat.y = repeat;
  return t;
}

export function createWorld(scene) {
  const grounds = {}, chunks = new Map(), pools = {};
  const ground = surface => grounds[surface] ||= new THREE.MeshLambertMaterial({ map: groundTexture(surface), flatShading: true });
  const poolMaterial = type => pools[type] ||= new THREE.MeshPhongMaterial({ color: POOLS[type].color, emissive: POOLS[type].color, emissiveIntensity: .25, specular: 0xffffff, shininess: 60, side: THREE.DoubleSide, transparent: true, opacity: .92 });
  const rampMaterial = new THREE.MeshLambertMaterial({ map: chevrons(), side: THREE.DoubleSide });
  const railMaterial = new THREE.MeshPhongMaterial({ map: chevrons('#ffffff', '#ff3f9b', 8), emissive: 0xff3f9b, emissiveIntensity: .2, specular: 0xffffff, shininess: 90, side: THREE.DoubleSide });
  const footMaterial = new THREE.MeshLambertMaterial({ color: 0x6a3fb0, side: THREE.DoubleSide, flatShading: true });

  const landmark = {
    pool: (f, z0) => new THREE.Mesh(drape(22, 3, (i, j) => {
      const a = i / 22 * Math.PI * 2, r = f.r * j / 3 * (1 + .13 * Math.sin(3 * a + f.s) + .07 * Math.sin(5 * a));
      return [f.s + Math.cos(a) * r, f.x + Math.sin(a) * r, .05];
    }, z0), poolMaterial(f.type)),
    ramp: (f, z0) => new THREE.Mesh(drape(6, 8, (i, j) => [f.s + j * .98, f.x + (i / 3 - 1) * (f.r - .5), .05], z0, true), rampMaterial),
  };

  // A rail is a tube, tapered at both ends. The ones on the track stand on a low wall.
  const rail = (l, z0, from, to) => {
    const n = Math.ceil((to - from) * 2), at = j => from + (to - from) * j / n, taper = j => clamp(Math.min(at(j) - l.s, l.s + l.length - at(j)) / 1.5, 0, 1);
    const lay = x => l.side ? bank(LIP) - bank(x) : 0;
    const tube = new THREE.Mesh(drape(8, n, (i, j) => {
      const a = i / 8 * Math.PI * 2, r = RAIL * taper(j), x = l.x + Math.cos(a) * r;
      return [at(j), x, lay(x) + l.h * taper(j) + Math.sin(a) * r];
    }, z0), railMaterial);
    if (l.side) return [tube];
    return [tube, new THREE.Mesh(drape(3, n, (i, j) => [at(j), l.x + (i < 2 ? -.17 : .17), i % 3 ? l.h * taper(j) : 0], z0), footMaterial)];
  };

  function build(c) {
    const s0 = c * CHUNK, z0 = zAt(s0), group = new THREE.Group();
    const sheet = new THREE.Mesh(drape(COLUMNS.length - 1, CHUNK, (i, j) => [s0 + j, COLUMNS[i], 0], z0), ground(ZONES[zoneAt(z0)].surface));
    group.add(sheet);
    const i = featureIndex(s0), f = [featureAt(i), featureAt(i + 1)].find(f => f && f.s >= s0 && f.s < s0 + CHUNK);
    if (landmark[f?.kind]) group.add(landmark[f.kind](f, z0));
    for (const l of rails) {
      const from = Math.max(l.s, s0), to = Math.min(l.s + l.length, s0 + CHUNK);
      if (to > from) group.add(...rail(l, z0, from, to));
    }
    group.traverse(m => { m.receiveShadow = true; });
    group.position.set(0, groundAt(0, z0), z0);
    group.userData.own = group.children.filter(m => m.isMesh).map(m => m.geometry);
    scene.add(group);
    return group;
  }

  // Sky dome, sun, clouds and stars travel with the camera.
  const sunlight = new THREE.Color(), uniforms = { top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() } };
  const sky = new THREE.Group();
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(100, 16, 12), new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 top, horizon; varying vec3 p; void main(){ gl_FragColor = vec4(mix(horizon, top, smoothstep(-.02, .5, normalize(p).y)), 1.); }',
  })));
  const toon = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const sun = new THREE.Mesh(buildModel('sun'), toon); sun.position.set(-9, 8, 80); sun.scale.setScalar(4); sky.add(sun);
  const CLOUDS = [[10, 9, 80, 2.6], [24, 6, 72, 3.5], [-28, 9, 70, 3.8], [-3, 12, 88, 1.8]];
  const clouds = CLOUDS.map(([x, y, z, s]) => {
    const m = new THREE.Mesh(buildModel('cloud'), toon); m.position.set(x, y, z); m.scale.setScalar(s); sky.add(m); return m;
  });
  for (const m of [sun, ...clouds]) m.rotation.y = Math.PI + Math.atan2(m.position.x, m.position.z);
  const starPoints = [...Array(260)].map(() => new THREE.Vector3().randomDirection()).map(v => v.setY(Math.abs(v.y)).multiplyScalar(96));
  const stars = new THREE.Points(new THREE.BufferGeometry().setFromPoints(starPoints), new THREE.PointsMaterial({ color: 0xffffff, size: 4, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
  sky.add(stars);
  scene.add(sky);
  scene.fog = new THREE.Fog(0xffffff, 1, 2);

  return {
    // Returns the sunlight colour for this spot.
    update(z, camera, time) {
      const s = stepsAt(z), L = scaleAt(z), here = Math.floor(s / CHUNK);
      for (let c = here - BEHIND; c <= here + AHEAD; c++) if (!chunks.has(c)) chunks.set(c, build(c));
      for (const [c, g] of chunks) if (c < here - BEHIND || c > here + AHEAD) { scene.remove(g); g.userData.own.forEach(o => o.dispose()); chunks.delete(c); }

      const at = Math.min(ZONES.length - 1, Math.max(0, s / ZONE_LENGTH)), a = LOOK[Math.floor(at)], b = LOOK[Math.min(ZONES.length - 1, Math.floor(at) + 1)], mix = THREE.MathUtils.smoothstep(at % 1, .88, 1);
      uniforms.top.value.lerpColors(a.top, b.top, mix); uniforms.horizon.value.lerpColors(a.horizon, b.horizon, mix);
      scene.fog.color.copy(uniforms.horizon.value); scene.fog.near = 40 * L; scene.fog.far = 125 * L;
      stars.material.opacity = a.stars + (b.stars - a.stars) * mix;
      sky.position.copy(camera.position); sky.scale.setScalar(camera.far / 110);
      clouds.forEach((m, i) => { m.position.x = CLOUDS[i][0] + Math.sin(time * .15 + i) * 2; m.scale.setScalar(CLOUDS[i][3] * (1 - stars.material.opacity)); });
      return sunlight.lerpColors(a.sun, b.sun, mix);
    },
  };
}
