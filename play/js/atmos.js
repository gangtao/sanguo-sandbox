// 气氛层：四季（地色、山色、树、飘落物）、昼夜天光、影子、夜里的灯火
// 全部是时间的纯函数：拖到任意时刻都能重算。三场战役共用同一份文件。
import * as THREE from 'three';
import { S, lerp, clamp, sst, hash } from './data.js';
import { C } from './camera.js';

// 天光：amb/sun 为 [r,g,b,强度]，dir 是光来的方向，bg 是纸色（夜里是青黑）
export const LIGHTS = {
  day: { amb: [1.0, 1.0, 1.0, 2.5], sun: [1.0, 0.98, 0.94, 0.72], dir: [-0.6, 1, 0.45], bg: [0.953, 0.922, 0.847] },      // 阴天：影子淡
  sunny: { amb: [1.0, 0.995, 0.98, 2.36], sun: [1.0, 0.95, 0.86, 1.0], dir: [-0.75, 0.95, 0.4], bg: [0.957, 0.925, 0.845] }, // 晴天：影子清楚
  dusk: { amb: [1.0, 0.945, 0.87, 2.38], sun: [1.0, 0.76, 0.52, 0.95], dir: [-1, 0.36, 0.3], bg: [0.955, 0.9, 0.81] },       // 黄昏：日头在西，影子拉长
  dawn: { amb: [0.76, 0.78, 0.92, 2.12], sun: [1.0, 0.78, 0.6, 0.95], dir: [1, 0.34, 0.3], bg: [0.72, 0.72, 0.8] },       // 拂晓：日头在东，冷里带暖
  night: { amb: [0.42, 0.51, 0.82, 1.82], sun: [0.62, 0.74, 1.0, 0.55], dir: [0.45, 1, 0.5], bg: [0.25, 0.3, 0.44] },     // 夜：青黑，月光
};
// 四季：tint 乘在地面上，snow 把地面往雪色带，top 是山头和树冠的颜色
export const SEASONS = {
  spring: { name: '春', tint: [0.955, 1.0, 0.925], snow: 0, top: [0.56, 0.8, 0.62], topK: 0.45, treeA: [0.66, 0.84, 0.56], treeB: [0.97, 0.74, 0.78], crown: 1, fall: 'petal' },
  summer: { name: '夏', tint: [0.9, 0.985, 0.87], snow: 0, top: [0.3, 0.62, 0.5], topK: 0.55, treeA: [0.4, 0.68, 0.44], treeB: [0.32, 0.6, 0.42], crown: 1.12, fall: null },
  autumn: { name: '秋', tint: [1.0, 0.95, 0.85], snow: 0, top: [0.86, 0.62, 0.34], topK: 0.6, treeA: [0.9, 0.7, 0.28], treeB: [0.84, 0.4, 0.24], crown: 1, fall: 'leaf' },
  cold: { name: '冬', tint: [0.955, 0.955, 0.94], snow: 0.12, top: [0.62, 0.7, 0.68], topK: 0.5, treeA: [0.72, 0.68, 0.56], treeB: [0.6, 0.56, 0.5], crown: 0.8, fall: null }, // 南方的冬天：草木枯黄，不下雪
  winter: { name: '冬', tint: [0.9, 0.925, 0.97], snow: 0.5, top: [0.97, 0.98, 1.0], topK: 0.9, treeA: [0.95, 0.96, 0.98], treeB: [0.9, 0.93, 0.96], crown: 0.8, fall: 'snow' },
};
const FALL = { snow: [1, 1, 1, 4.2, 1], leaf: [0.82, 0.5, 0.2, 3.6, 0.3], petal: [0.98, 0.7, 0.76, 3.4, 0.3] }; // 颜色、像素大小、数量比例：雪密，叶和花疏

// 地面、山头着色器共用的 uniform
export const U = {
  tint: { value: new THREE.Color(1, 1, 1) }, snow: { value: 0 }, top: { value: new THREE.Color(1, 1, 1) }, topK: { value: 0 },
  rect: { value: new THREE.Vector2(1, 1) }, hole: { value: new THREE.Vector3(0, 0, 0) },
};
// 戏台搭起来时，台下的树让开（不然树冠会从台面钻出来）
function holed(mat) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uHole = U.hole;
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec2 vWxz;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\n vWxz = (modelMatrix * instanceMatrix * vec4(0., 0., 0., 1.)).xz;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 uHole; varying vec2 vWxz;\nvoid main() {\n if (distance(vWxz, uHole.xy) < uHole.z) discard;');
  };
  return mat;
}
// 地面：只给图框以内的部分上季节色
export function seasonGround(sh) {
  Object.assign(sh.uniforms, { uTint: U.tint, uSnow: U.snow, uRect: U.rect });
  sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 uTint; uniform float uSnow; uniform vec2 uRect;\nvoid main() {')
    .replace('#include <map_fragment>', `#include <map_fragment>
    { vec2 q = abs(vMapUv - .5) * 2.; float inMap = step(q.x, uRect.x) * step(q.y, uRect.y);
      vec3 sc = mix(diffuseColor.rgb * uTint, vec3(.955, .965, .985), uSnow * (1. - .55 * smoothstep(.02, .2, diffuseColor.b - diffuseColor.r)));
      diffuseColor.rgb = mix(diffuseColor.rgb, sc, inMap); }`);
}
// 馒头山：山头颜色随季节（春翠、夏青、秋赭、冬白）
export function seasonDome(mat) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uTop: U.top, uTopK: U.topK });
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying float vLy;\nvoid main() {\n vLy = position.y;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform vec3 uTop; uniform float uTopK; varying float vLy;\nvoid main() {')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(diffuseColor.rgb, uTop, uTopK * smoothstep(.3, .88, vLy));');
  };
  return mat;
}

const A = { scene: null, amb: null, sun: null, trees: null, fall: null, glow: null, glowN: 0, k: { night: 0 }, season: null, groundY: null };
export const AT = A;
const GLOW_MAX = 96;

export function initAtmos(scene, renderer, amb, sun, ctx) {
  A.scene = scene; A.amb = amb; A.sun = sun; A.groundY = ctx.groundY;
  U.rect.value.set(ctx.mapW / ctx.texW, ctx.mapH / ctx.texH);
  // 影子：日头（夜里是月亮）投影，范围跟着镜头走
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
  scene.add(sun.target);
  buildTrees(scene, ctx); buildFall(scene); buildGlow(scene);
  // 夜戏台上的火光：一盏暖色点光，平时强度为零
  A.fire = new THREE.PointLight(0xffa24a, 0, 70, 1.3); scene.add(A.fire);
}

// ───── 树丛：平原上疏疏几丛，颜色随四季 ─────
function buildTrees(scene, ctx) {
  const pts = [], N = 10;
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI; pts.push(new THREE.Vector2(Math.max(0.001, Math.sin(a) * (0.86 + 0.14 * Math.cos(a))), 0.55 - Math.cos(a) * 0.62)); }
  const crown = new THREE.LatheGeometry(pts, 9), trunk = new THREE.CylinderGeometry(0.1, 0.15, 0.7, 5).translate(0, 0.3, 0);
  const lists = [[], []], step = ctx.treeStep || 7.5, hw = ctx.mapW / 2 - 5, hh = ctx.mapH / 2 - 5;
  let k = 0;
  for (let z = -hh; z < hh; z += step) for (let x = -hw; x < hw; x += step) {
    k++;
    const grove = hash(Math.floor(x / (step * 3)) * 7.3 + Math.floor(z / (step * 3)) * 13.7);
    if (grove < 0.58 || hash(k * 1.7) < 0.34) continue;
    const jx = x + (hash(k) - 0.5) * step * 0.9, jz = z + (hash(k + 0.5) - 0.5) * step * 0.9;
    if (Math.abs(jx) > hw || Math.abs(jz) > hh || ctx.elevAt(jx, jz) > (ctx.treeMaxElev || 200) || ctx.blocked(jx, jz)) continue;
    const n = 1 + Math.floor(hash(k + 0.3) * 2.6);
    for (let j = 0; j < n; j++) {
      const a = hash(k + j * 0.37) * 6.28, r = j ? 1.3 + hash(k + j) * 0.9 : 0, tx = jx + Math.cos(a) * r, tz = jz + Math.sin(a) * r * 0.7;
      if (ctx.blocked(tx, tz)) continue;
      lists[hash(k * 3.1 + j) > 0.76 ? 1 : 0].push([tx, tz, 0.75 + hash(k + j * 0.9) * 0.55, k + j * 0.21]);
    }
  }
  const mats = [holed(new THREE.MeshLambertMaterial()), holed(new THREE.MeshLambertMaterial())], tmat = holed(new THREE.MeshLambertMaterial({ color: 0x8a6a4c }));
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(), g = new THREE.Group();
  A.trees = { g, mats, crowns: [], lists, crown: 1 };
  lists.forEach((L, li) => {
    if (!L.length) return;
    const im = new THREE.InstancedMesh(crown, mats[li], L.length), it = new THREE.InstancedMesh(trunk, tmat, L.length);
    L.forEach(([x, z, s, id], i) => {
      const y = ctx.groundY(x, z);
      m.compose(new THREE.Vector3(x, y + 0.45 * s, z), q, new THREE.Vector3(s * 0.9, s, s * 0.9)); im.setMatrixAt(i, m);
      m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)); it.setMatrixAt(i, m);
      const v = 0.9 + hash(id + 0.9) * 0.16; c.setRGB(v, v, v); im.setColorAt(i, c);
    });
    im.castShadow = it.castShadow = true; im.frustumCulled = it.frustumCulled = false;
    g.add(im, it); A.trees.crowns.push(im);
  });
  scene.add(g);
}

// ───── 飘落物：冬雪、秋叶、春花 ─────
function buildFall(scene) {
  const N = 110, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 15); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const mat = new THREE.PointsMaterial({ size: 4, sizeAttenuation: false, map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, depthTest: false, toneMapped: false });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; pts.renderOrder = 6; pts.visible = false; scene.add(pts);
  A.fall = { pts, N };
}
function updateFall(t, kind, k, wind) {
  const F = A.fall; F.pts.visible = !!kind && k > 0.02; if (!F.pts.visible) return;
  const c = C.cur, P = F.pts.geometry.attributes.position, a = P.array, col = FALL[kind];
  const W = c.d * 1.25, D = c.d * 0.95, H = c.d * 0.42, slow = kind === 'snow' ? 1 : 0.7;
  for (let i = 0; i < F.N; i++) {
    const u = (t * (0.085 + hash(i) * 0.05) * slow + hash(i + 0.3)) % 1, sway = Math.sin(t * (0.8 + hash(i + 0.7)) + i) * 0.035;
    a[i * 3] = c.x + (hash(i + 0.11) - 0.5 + sway + (wind || 0) * u * 0.25) * W;
    a[i * 3 + 1] = H * (1 - u);
    a[i * 3 + 2] = c.z + (hash(i + 0.53) - 0.5) * D + H * 0.2;
  }
  P.needsUpdate = true;
  F.pts.geometry.setDrawRange(0, Math.round(F.N * col[4]));
  F.pts.material.color.setRGB(col[0], col[1], col[2]); F.pts.material.size = col[3] * (innerHeight > 900 ? 1.3 : 1); F.pts.material.opacity = 0.92 * k;
}

// ───── 夜里的灯火：城池、营寨、火把在地上映出的暖光 ─────
const glowGeo = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
function buildGlow(scene) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { k: { value: 0 } }, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: 'attribute float aI; varying vec2 vU; varying float vI; void main(){ vU=uv; vI=aI; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float k; varying vec2 vU; varying float vI; void main(){ float r=length(vU-.5)*2.; float f=pow(max(0.,1.-r),1.7); gl_FragColor=vec4(vec3(1.,.66,.3)*f*k*vI,1.);
      #include <colorspace_fragment>
    }`,
  });
  const im = new THREE.InstancedMesh(glowGeo, mat, GLOW_MAX); im.geometry = glowGeo.clone();
  im.geometry.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(GLOW_MAX), 1));
  im.frustumCulled = false; im.renderOrder = -2; im.count = 0; scene.add(im); A.glow = im;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
// 每帧先 glowReset，再由城池、部队、戏台各自 addGlow
export function glowReset() { A.glowN = 0; }
export function addGlow(x, y, z, r, inten = 1) {
  if (A.k.night < 0.03 || A.glowN >= GLOW_MAX) return;
  _m.compose(_v.set(x, y + 0.12, z), _q, _s.set(r, 1, r)); A.glow.setMatrixAt(A.glowN, _m);
  A.glow.geometry.attributes.aI.array[A.glowN++] = inten;
}
export function glowCommit(t) {
  const im = A.glow; im.count = A.glowN; im.visible = A.glowN > 0;
  if (!im.visible) return;
  im.instanceMatrix.needsUpdate = true; im.geometry.attributes.aI.needsUpdate = true;
  im.material.uniforms.k.value = A.k.night * (0.2 + 0.018 * Math.sin(t * 9) + 0.014 * Math.sin(t * 23));
}

// 当前节拍和上一拍之间渐变
function blendOf(t, key, dur) {
  const a = actAtT(t); let b = a.beats[0]; for (const x of a.beats) if (x.t0 <= t) b = x;
  const p = S.beats[b.gi - 1] || b, k = sst(0, dur, t - (b.i === 0 ? b.act.start : b.t0));
  return [p[key], b[key], k, b];
}
function actAtT(t) { let r = S.acts[0]; for (const a of S.acts) if (a.start <= t) r = a; return r; }
const mixA = (x, y, k) => x.map((v, j) => lerp(v, y[j], k));

export function updateAtmos(t, scene, stage) {
  if (stage) { const P = stage.vg.P, k = stage.g.scale.x; U.hole.value.set(P.x, P.z, 13.5 * k); A.fire.position.set(P.x + 2 * k, stage.g.position.y + 7 * k, P.z + 5 * k); } else U.hole.value.z = 0;
  // 天光
  const [l0, l1, lk, beat] = blendOf(t, 'light', 2.8), L0 = LIGHTS[l0] || LIGHTS.day, L1 = LIGHTS[l1] || LIGHTS.day;
  const am = mixA(L0.amb, L1.amb, lk), su = mixA(L0.sun, L1.sun, lk), d = mixA(L0.dir, L1.dir, lk), bg = mixA(L0.bg, L1.bg, lk);
  const night = A.k.night = (l0 === 'night' ? 1 - lk : 0) + (l1 === 'night' ? lk : 0);
  A.amb.color.setRGB(am[0], am[1], am[2]); A.amb.intensity = am[3]; A.sun.color.setRGB(su[0], su[1], su[2]); A.sun.intensity = su[3];
  // 四季
  const [s0, s1, sk] = blendOf(t, 'season', 4.5), P0 = SEASONS[s0] || SEASONS.autumn, P1 = SEASONS[s1] || SEASONS.autumn;
  const tint = mixA(P0.tint, P1.tint, sk), top = mixA(P0.top, P1.top, sk);
  U.tint.value.setRGB(tint[0], tint[1], tint[2]); U.snow.value = lerp(P0.snow, P1.snow, sk); U.top.value.setRGB(top[0], top[1], top[2]); U.topK.value = lerp(P0.topK, P1.topK, sk);
  A.season = sk > 0.5 ? s1 : s0;
  // 纸色跟着季节和天光走（图框外的远景也是这个颜色）
  const w = U.snow.value * 0.5;
  scene.background.setRGB(lerp(bg[0], bg[0] * 0.985, w), lerp(bg[1], bg[1] * 1.0, w), lerp(bg[2], bg[2] * 1.06, w), THREE.SRGBColorSpace);
  // 影子范围跟着镜头：近景影子细，全景也罩得住
  const c = C.cur, R = clamp(c.d * 0.62, 34, 300), dl = Math.hypot(d[0], d[1], d[2]), sh = A.sun.shadow, cam = sh.camera;
  A.sun.target.position.set(c.x, 0, c.z - R * 0.12); A.sun.position.set(c.x + d[0] / dl * 420, d[1] / dl * 420, c.z - R * 0.12 + d[2] / dl * 420);
  if (Math.abs(cam.right - R) > 0.5) { cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R; cam.near = 40; cam.far = 900; cam.updateProjectionMatrix(); }
  sh.normalBias = R * 0.004; sh.radius = 2.2;
  // 树：全景时收起，保持大图干净
  const T = A.trees, tv = 1 - sst(250, 370, c.d);
  T.g.visible = tv > 0.02;
  if (T.g.visible) {
    T.g.scale.y = Math.max(0.02, tv);
    const ca = mixA(P0.treeA, P1.treeA, sk), cb = mixA(P0.treeB, P1.treeB, sk);
    T.mats[0].color.setRGB(ca[0], ca[1], ca[2]); T.mats[1].color.setRGB(cb[0], cb[1], cb[2]);
  }
  // 飘落物：换季时淡出淡入；戏台和近景少一些
  const f0 = P0.fall, f1 = P1.fall, fk = f0 === f1 ? 1 : Math.abs(sk - 0.5) * 2;
  updateFall(t, sk > 0.5 ? f1 : f0, fk * (beat.calm ? 0 : 1), beat.wind || 0);
  A.fire.intensity = stage ? night * stage.g.scale.x * (46 + 5 * Math.sin(t * 9) + 3 * Math.sin(t * 23)) : 0;
  return A.k;
}
