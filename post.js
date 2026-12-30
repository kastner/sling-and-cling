import * as THREE from 'three';

const MAX_SPLATS = 10;
const ZONES = [
  [0.08, 0.84, 0.66, 0.28], [0.08, 0.84, 0.66, 0.28], // top bias (drips down edges)
  [0.05, 0.20, 0.14, 0.76], [0.75, 0.20, 0.14, 0.76], // left & right borders
  [0.08, 0.84, 0.06, 0.14],                           // bottom edge
];

const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tScene;
uniform vec2 uRes;
uniform float uTime;
uniform vec4 uFx; // queasy, speed, pulse, wash
uniform vec3 uInk; // how much of the page is drawn, a number that changes when the pen redraws it, and exposure
uniform int uSplatCount;
uniform vec4 uSplatA[${MAX_SPLATS}]; // x, y, size, age (0..1)
uniform vec4 uSplatB[${MAX_SPLATS}]; // linear r, g, b, seed
varying vec2 vUv;

// C2 metaball kernel + exact analytic gradient (smooth dome, zero centre crease)
void addBall(vec2 p, float r, float w, inout float M, inout vec2 dM) {
  float invR2 = 1.0 / (r * r), u = dot(p, p) * invR2;
  if (u < 1.0) { float q = 1.0 - u; M += w * q * q * q; dM += (-6.0 * w * q * q * invR2) * p; }
}

vec3 hueRotate(vec3 c, float a) {
  const vec3 k = vec3(0.57735027);
  float cs = cos(a), sn = sin(a);
  return max(c * cs + cross(k, c) * sn + k * dot(k, c) * (1.0 - cs), 0.0);
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uInk.y) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}
float tone(vec2 uv) { return sqrt(min(1.0, dot(texture2D(tScene, clamp(uv, 0.001, 0.999)).rgb, vec3(0.30, 0.59, 0.11)))); }
// One set of pen strokes: how much ink is at p. Strokes wobble, and swell as the tone gets darker than the limit.
float strokes(vec2 p, float angle, float limit, float t) {
  if (t > limit) return 0.0;
  float c = cos(angle), s = sin(angle), dark = min((limit - t) * 5.0, 1.0);
  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  float line = abs(fract(p.y + 0.35 * noise(p * vec2(0.16, 0.7) + angle)) - 0.5);
  float width = dark * (0.17 + 0.14 * noise(p * vec2(0.4, 1.0)));
  return 1.0 - smoothstep(width - 0.10, width + 0.10, line + 0.10 * (1.0 - dark));
}

void main() {
  float asp = uRes.x / uRes.y, qz = uFx.x, spd = uFx.y, pls = uFx.z, wsh = uFx.w;
  vec2 uv = vUv;
  float washSheen = 0.0;
  if (wsh > 0.001) {
    float waveY = 1.18 - (1.0 - wsh) * 1.48;
    float band = exp(-pow((uv.y - waveY) * 4.5, 2.0)) * wsh;
    float rip = sin(uv.x * 28.0 + uTime * 15.0) * 0.65 + sin((uv.y - waveY) * 44.0) * 0.65;
    uv += vec2(rip * 0.012, -0.026 * band) * band;
    washSheen = band * (0.18 + 0.16 * max(rip, 0.0));
  }

  // Evaluate lens globs first so refraction piggybacks on the single scene tap
  float gThick = 0.0, gShadow = 0.0, gThin = 0.0;
  vec2 gGrad = vec2(0.0);
  vec3 gColSum = vec3(0.0);
  if (uSplatCount > 0) {
    for (int i = 0; i < ${MAX_SPLATS}; i++) {
      if (i >= uSplatCount) break;
      vec4 sa = uSplatA[i];
      float age = sa.w;
      float R = sa.z * smoothstep(0.0, 0.032, age) * (1.16 - 0.16 * smoothstep(0.032, 0.09, age));
      float slide = pow(max(0.0, age - 0.10), 1.65) * 0.42;
      vec2 d = (vUv - sa.xy) * vec2(asp, 1.0);
      if (abs(d.x) > R * 2.6 || d.y > R * 2.5 || d.y < -slide - R * 2.2) continue;

      float thin = 1.0 - smoothstep(0.45, 1.0, age), seed = uSplatB[i].w;
      float s1 = seed * 6.2831, s2 = seed * 17.31, s3 = seed * 31.7;
      float rMain = R * (1.0 - 0.22 * clamp(slide / (R * 3.4 + 0.01), 0.0, 1.0));
      vec2 d0 = d - vec2(0.0, -slide * 0.12), dM = vec2(0.0);
      float M = 0.0;
      addBall(d0, rMain * 1.18, 0.85, M, dM);

      for (int j = 0; j < 4; j++) {
        float fj = float(j), a = s1 + fj * 1.56 + sin(s2 + fj * 2.3) * 0.48;
        float off = rMain * (0.42 + 0.34 * fract(seed * (4.1 + fj * 2.7)));
        addBall(d0 - vec2(cos(a), sin(a)) * off, rMain * (0.58 + 0.28 * fract(seed * (8.3 + fj * 1.9))), 0.65, M, dM);
      }
      if (slide > 0.002) {
        float t = clamp(-d.y / slide, 0.0, 1.0), wx = sin(t * 4.5 + s3) * R * 0.07 * t;
        addBall(vec2(d.x - wx, d.y + t * slide), R * (0.46 + 0.16 * (1.0 - t) * (1.0 - t) + 0.32 * t * t), 0.44 + 0.18 * t, M, dM);
        addBall(d - vec2(sin(4.5 + s3) * R * 0.07, -slide), R * 0.94, 0.92, M, dM);
      }
      for (int k = 0; k < 4; k++) {
        float fk = float(k), a = s2 + fk * 1.65 + cos(s3 + fk * 2.9) * 0.44;
        vec2 dir = vec2(cos(a), sin(a));
        vec2 sd = d - dir * R * (1.25 + 0.72 * fract(seed * (5.3 + fk * 3.1))) + vec2(0.0, slide * 0.22);
        addBall(sd - dir * dot(sd, dir) * 0.18, R * (0.28 + 0.20 * fract(seed * (9.7 + fk * 2.1))), 0.72, M, dM);
      }

      float edge = M - 0.28, aa = max(length(dM) * 0.0018, 0.014);
      gShadow = max(gShadow, smoothstep(0.12, 0.28, M) * (1.0 - smoothstep(-aa, aa, edge)) * thin * 0.24);
      if (edge > -aa) {
        float cov = smoothstep(-aa, aa, edge), raw = max(edge, 0.0);
        float h = pow(raw / (raw + 0.24), 0.56) * thin;
        vec2 gr = dM * (0.14 / pow(max(raw, 0.025) + 0.24, 1.75)) * thin;
        float gl = length(gr);
        if (gl > 22.0) gr *= 22.0 / gl;
        gGrad += gr * cov; gThick += h * cov; gThin = max(gThin, cov * thin);
        gColSum += uSplatB[i].rgb * max(h * cov, 0.001);
      }
    }
  }

  vec2 rc = uv - 0.5;
  float edgeR = length(rc) * 2.0; // 0 at centre, 1 at all 4 screen edges
  vec2 suv = 0.5 + rc / (1.0 + pls * 0.045 + qz * 0.042 * sin(uTime * 1.35));
  if (qz > 0.001) {
    vec2 swim = vec2(sin(suv.y * 5.2 + uTime * 1.9) + 0.5 * cos(suv.x * 3.6 - uTime * 1.3),
                     cos(suv.x * 4.6 + uTime * 1.6) + 0.5 * sin(suv.y * 3.3 + uTime * 1.1));
    suv += swim * (0.011 + 0.008 * edgeR) * qz;
  }

  vec3 gN = normalize(vec3(-gGrad * 0.09, 1.0));
  vec2 ruv = clamp(suv + gN.xy * 0.028 * clamp(gThick * 1.4, 0.0, 1.0) * vec2(1.0 / asp, 1.0), 0.001, 0.999);
  vec3 col = texture2D(tScene, ruv).rgb;

  // Radial blur toward edges at high speed (3 taps; centre stays crisp)
  float spEdge = smoothstep(0.52, 1.25, edgeR);
  if (spd > 0.01 && spEdge > 0.001) {
    vec2 s = rc * spEdge * spd * 0.026;
    col = col * 0.46 + texture2D(tScene, clamp(ruv - s, 0.001, 0.999)).rgb * 0.27
        + texture2D(tScene, clamp(ruv - s * 2.0, 0.001, 0.999)).rgb * 0.17
        + texture2D(tScene, clamp(ruv - s * 3.0, 0.001, 0.999)).rgb * 0.10;
  }
  // Queasy chromatic split, double vision, slow hue rotation (3 taps)
  if (qz > 0.005) {
    vec2 ca = vec2(cos(uTime * 0.9), sin(uTime * 0.9)) * 0.0085 * qz;
    col.r = mix(col.r, texture2D(tScene, clamp(ruv + ca, 0.001, 0.999)).r, 0.72 * qz);
    col.b = mix(col.b, texture2D(tScene, clamp(ruv - ca, 0.001, 0.999)).b, 0.72 * qz);
    vec2 dbl = vec2(cos(uTime * 1.25), sin(uTime * 0.85)) * 0.017 * qz;
    col = mix(col, texture2D(tScene, clamp(ruv + dbl, 0.001, 0.999)).rgb, 0.24 * qz);
    col = hueRotate(col, qz * (0.55 * sin(uTime * 0.75) + 0.35));
  }
  if (spd > 0.01) {
    float ang = atan(rc.y, rc.x * asp);
    float st = pow(max(0.0, sin(ang * 26.0 + sin(ang * 7.0) * 2.0)), 10.0)
             + pow(max(0.0, sin(ang * 43.0 - cos(ang * 11.0) * 1.5)), 12.0) * 0.8;
    col += vec3(st * (0.5 + 0.5 * sin(edgeR * 7.5 - uTime * 13.0 + ang * 3.0)) * smoothstep(0.62, 1.18, edgeR) * spd * 0.40);
  }

  col = (col * (1.0 + pls * 0.14) + vec3(washSheen)) * (1.0 - smoothstep(0.44, 0.96, length(vUv - 0.5)) * 0.14) * (1.0 - gShadow);
  if (gThin > 0.001) {
    vec3 gc = gColSum / max(gThick, 0.001), L1 = normalize(vec3(-0.45, 0.65, 0.60));
    vec3 H1 = normalize(L1 + vec3(0.0, 0.0, 1.0)), H2 = normalize(normalize(vec3(0.48, -0.52, 0.55)) + vec3(0.0, 0.0, 1.0));
    float thick = clamp(gThick, 0.0, 1.0);
    vec3 rim = mix(col, col * (0.45 + 0.65 * gc) + gc * 0.45, gThin);
    vec3 body = gc * (0.72 + 0.28 * max(dot(gN, L1), 0.0)) * mix(1.16, 0.90, thick * 0.7);
    float spec = pow(max(dot(gN, H1), 0.0), 72.0) * 1.55 + pow(max(dot(gN, H1), 0.0), 16.0) * 0.26 + pow(max(dot(gN, H2), 0.0), 32.0) * 0.40;
    col = mix(rim, body, clamp(gThin * (0.52 + 0.42 * smoothstep(0.08, 0.58, thick)), 0.0, 0.94));
    col += (vec3(spec) + mix(gc, vec3(1.0), 0.72) * pow(1.0 - gN.z, 2.2) * 0.28) * gThin * smoothstep(0.0, 0.28, gThick);
  }
  // Ink: the finished picture redrawn as a pen drawing, soaking out from the middle of the page
  if (uInk.x > 0.001) {
    vec2 page = (vUv - 0.5) * vec2(asp, 1.0);
    float reach = length(page) + 0.10 * (noise(page * 9.0) - 0.5) + 0.05 * (noise(page * 34.0) - 0.5);
    float drawn = 1.0 - smoothstep(-0.012, 0.012, reach - uInk.x * 0.80);
    if (drawn > 0.0) {
      vec2 px = 1.3 * vec2(1.0 / asp, 1.0) / 844.0, p = page * 150.0;
      float t = sqrt(min(1.0, dot(col, vec3(0.30, 0.59, 0.11)))) * uInk.z;
      float edge = length(vec2(tone(ruv + vec2(px.x, 0.0)) - tone(ruv - vec2(px.x, 0.0)), tone(ruv + vec2(0.0, px.y)) - tone(ruv - vec2(0.0, px.y))));
      float ink = max(strokes(p, 0.80, 0.78, t), strokes(p, -0.72, 0.60, t));
      ink = max(ink, max(strokes(p * 1.1, 0.05, 0.44, t), strokes(p * 1.2, 1.52, 0.30, t)));
      ink = max(ink, smoothstep(0.05, 0.14, edge * uInk.z));
      vec3 paper = vec3(0.90 + 0.05 * noise(p * 1.7));
      col = mix(col, mix(paper, vec3(0.012), ink), drawn);
    }
    col *= 1.0 - 0.85 * smoothstep(0.016, 0.007, abs(reach - uInk.x * 0.80)) * step(uInk.x, 0.999); // a wet black rim as it spreads
  }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createPost(renderer) {
  const tmpCol = new THREE.Color(), splats = [];
  const rt = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType, samples: 4,
  });
  const uSplatA = Array.from({ length: MAX_SPLATS }, () => new THREE.Vector4(0, 0, 0, 0));
  const uSplatB = Array.from({ length: MAX_SPLATS }, () => new THREE.Vector4(0, 0, 0, 0));
  const uniforms = {
    tScene: { value: rt.texture }, uRes: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 }, uFx: { value: new THREE.Vector4(0, 0, 0, 0) },
    uInk: { value: new THREE.Vector3(0, 0, 1) }, uSplatCount: { value: 0 }, uSplatA: { value: uSplatA }, uSplatB: { value: uSplatB },
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, uniforms, depthTest: false, depthWrite: false,
  }));
  const postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  postScene.add(mesh);

  function resize() {
    const size = renderer.getDrawingBufferSize(uniforms.uRes.value);
    rt.setSize(size.x, size.y);
  }
  function pickPos(small) {
    for (let tries = 0; tries < 8; tries++) {
      const z = small ? [0.14, 0.72, 0.18, 0.68] : ZONES[(Math.random() * ZONES.length) | 0];
      const x = z[0] + Math.random() * z[1], y = z[2] + Math.random() * z[3];
      if (!splats.some(s => s.age < 0.25 && Math.hypot(s.x - x, s.y - y) < 0.14)) return [x, y];
    }
    return [Math.random() < 0.5 ? 0.12 : 0.88, 0.72 + Math.random() * 0.2];
  }
  function splat(colorHex) {
    tmpCol.set(colorHex);
    for (let i = 0; i < 5; i++) {
      const stray = Math.random() < 0.14, [x, y] = pickPos(stray);
      const r = stray ? 0.027 + Math.random() * 0.017 : 0.041 + Math.random() * 0.034;
      if (splats.length >= MAX_SPLATS) splats.shift();
      splats.push({ x, y, r, age: 0, life: 3.2 + Math.random() * 1.6, cr: tmpCol.r, cg: tmpCol.g, cb: tmpCol.b, seed: Math.random() });
    }
  }
  function wash() { uniforms.uFx.value.w = 1; }
  function update(dt, { queasy, speed, pulse, ink, redraw, exposure }) {
    uniforms.uTime.value += dt;
    uniforms.uInk.value.set(ink, redraw, exposure);
    const fx = uniforms.uFx.value, washing = fx.w > 0;
    fx.set(queasy, speed, pulse, Math.max(0, fx.w - dt * 1.15));
    for (let i = splats.length - 1; i >= 0; i--) {
      splats[i].age += dt / splats[i].life + (washing ? dt * 2.4 : 0);
      if (splats[i].age >= 1) splats.splice(i, 1);
    }
    uniforms.uSplatCount.value = splats.length;
    for (let i = 0; i < splats.length; i++) {
      const s = splats[i];
      uSplatA[i].set(s.x, s.y, s.r, s.age);
      uSplatB[i].set(s.cr, s.cg, s.cb, s.seed);
    }
  }
  function render(scene, camera) {
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }
  resize();
  return { resize, splat, wash, update, render };
}
