// 舆图地面：宣纸底、真实高程、河道、道路、边框；馒头山；Q 版小城
import * as THREE from 'three';
import { S, X, Z, MAPW, MAPH, MARGIN, hash, clamp, sst, SIDE } from './data.js';
import { B, mk, MAT, OUT_MID, outlineMat, GOLD, INK } from './chibi.js';
import { initAtmos, seasonGround, seasonDome } from './atmos.js';

export const T = { elev: null, ew: 0, eh: 0, mesh: null, cities: [], domes: null, df: null };
const HS = 2.3 / 1000;
const TW = MAPW + MARGIN * 2, TH = MAPH + MARGIN * 2;

export function elevAt(x, z) {
  const u = (x + MAPW / 2) / MAPW * (T.ew - 1), v = (z + MAPH / 2) / MAPH * (T.eh - 1);
  if (u < 0 || v < 0 || u > T.ew - 1 || v > T.eh - 1) return 60;
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, w = T.ew, e = T.elev;
  const i1 = Math.min(i + 1, w - 1), j1 = Math.min(j + 1, T.eh - 1);
  return (e[j * w + i] * (1 - fu) + e[j * w + i1] * fu) * (1 - fv) + (e[j1 * w + i] * (1 - fu) + e[j1 * w + i1] * fu) * fv;
}
const edgeFade = (x, z) => sst(0, 7, MAPW / 2 - Math.abs(x)) * sst(0, 7, MAPH / 2 - Math.abs(z));
// 到长江和各城的距离场：峡江两岸和城池周围把山压低，人物和营寨不会被山挡住
const DG = 2, DW = Math.ceil(MAPW / DG) + 1, DH = Math.ceil(MAPH / DG) + 1;
function buildDist() {
  const d = T.df = new Float32Array(DW * DH).fill(99), J = S.jiang, pl = Object.values(S.P).filter(p => !p.offmap);
  for (let j = 0; j < DH; j++) for (let i = 0; i < DW; i++) {
    const x = -MAPW / 2 + i * DG, z = -MAPH / 2 + j * DG; let m = 99;
    for (let k = 0; k < J.length; k += 2) { const q = J[k], dd = Math.abs(q[0] - x) + Math.abs(q[1] - z); if (dd < m * 1.5) m = Math.min(m, Math.hypot(q[0] - x, q[1] - z)); }
    for (const p of pl) m = Math.min(m, Math.hypot(p.x - x, p.z - z) + 2);
    d[j * DW + i] = m;
  }
}
export function distJ(x, z) {
  const u = clamp((x + MAPW / 2) / DG, 0, DW - 1.001), v = clamp((z + MAPH / 2) / DG, 0, DH - 1.001), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, d = T.df;
  return (d[j * DW + i] * (1 - fu) + d[j * DW + i + 1] * fu) * (1 - fv) + (d[(j + 1) * DW + i] * (1 - fu) + d[(j + 1) * DW + i + 1] * fu) * fv;
}
export const groundY = (x, z) => Math.max(0, elevAt(x, z)) * HS * edgeFade(x, z) * (0.22 + 0.78 * sst(4, 20, distJ(x, z)));

const loadImg = u => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
const ROADS = [['yiling', 'dangyang'], ['dangyang', 'maicheng'], ['maicheng', 'jiangling'], ['yiling', 'zhijiang'], ['zhijiang', 'jiangling'], ['jiangling', 'gongan'], ['dangyang', 'zhangxiang'], ['xiaoting', 'yidao'], ['yidao', 'henshan'], ['zhuoxiang', 'xiaoting'], ['maanshan', 'zhuoxiang']];

export async function buildTerrain(scene, renderer, amb, sun) {
  const img = await loadImg('map/height.png');
  const w = T.ew = img.width, h = T.eh = img.height;
  const c0 = document.createElement('canvas'); c0.width = w; c0.height = h;
  const g0 = c0.getContext('2d', { willReadFrequently: true }); g0.drawImage(img, 0, 0);
  const id = g0.getImageData(0, 0, w, h), d = id.data, E = T.elev = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) E[i] = d[i * 4] * 256 + d[i * 4 + 1] - (S.meta.offset || 0);
  buildDist();
  // 淡彩底图：平原纸色，山地淡石青，轻微晕染
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, e = E[k];
    const ex = E[j * w + Math.min(i + 2, w - 1)] - E[j * w + Math.max(i - 2, 0)], ey = E[Math.min(j + 2, h - 1) * w + i] - E[Math.max(j - 2, 0) * w + i];
    const m = sst(160, 1000, e) * 0.5, hi = sst(900, 2100, e), sh = clamp((ex - ey) * 0.0007, -0.045, 0.045) * m;
    const blot = (Math.sin(i * 0.011 + Math.sin(j * 0.013) * 2) * Math.sin(j * 0.009 + Math.sin(i * 0.007) * 2)) * 0.012;
    let r = 243, g = 235, b = 216;
    r += (176 - r) * m * 0.62; g += (204 - g) * m * 0.62; b += (198 - b) * m * 0.62;
    r += (150 - r) * hi * 0.3; g += (190 - g) * hi * 0.3; b += (188 - b) * hi * 0.3;
    const f = 1 + sh + blot;
    d[k * 4] = r * f; d[k * 4 + 1] = g * f; d[k * 4 + 2] = b * f; d[k * 4 + 3] = 255;
  }
  g0.putImageData(id, 0, 0);

  const PPU = 6.6, cw = Math.round(TW * PPU), ch = Math.round(TH * PPU);
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const g = cv.getContext('2d');
  const px = x => (x + TW / 2) * PPU, pz = z => (z + TH / 2) * PPU;
  g.fillStyle = '#f3ebd8'; g.fillRect(0, 0, cw, ch);
  const mx = px(-MAPW / 2), my = pz(-MAPH / 2), mw = MAPW * PPU, mh = MAPH * PPU;
  g.imageSmoothingQuality = 'high'; g.drawImage(c0, mx, my, mw, mh);
  g.save(); g.beginPath(); g.rect(mx, my, mw, mh); g.clip();
  g.lineCap = g.lineJoin = 'round';
  // 道路
  g.strokeStyle = 'rgba(160,118,78,0.62)'; g.lineWidth = 1.7;
  ROADS.forEach(([a, b], k) => {
    const A = S.P[a], Bp = S.P[b], dx = Bp.x - A.x, dz = Bp.z - A.z, sg = hash(k) - 0.5;
    g.beginPath(); g.moveTo(px(A.x), pz(A.z)); g.quadraticCurveTo(px((A.x + Bp.x) / 2 - dz * 0.16 * sg), pz((A.z + Bp.z) / 2 + dx * 0.16 * sg), px(Bp.x), pz(Bp.z)); g.stroke();
  });
  // 河道：淡青宽带
  const path = pts => { g.beginPath(); pts.forEach((p, i) => { const x = px(X(p[0])), y = pz(Z(p[1])); i ? g.lineTo(x, y) : g.moveTo(x, y); }); };
  for (const pass of [0, 1, 2]) for (const r of S.rivers.rivers) {
    const wpx = r.w * 100 * PPU * (r.name === '江' ? 1.7 : 2.0);
    path(r.pts);
    if (pass === 0) { g.strokeStyle = 'rgba(96,132,140,0.42)'; g.lineWidth = wpx + 3; }
    else if (pass === 1) { g.strokeStyle = '#b9d9de'; g.lineWidth = wpx; }
    else { g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = wpx * 0.3; g.setLineDash([wpx * 2.2, wpx * 3.1]); }
    g.stroke(); g.setLineDash([]);
  }
  for (const L of S.rivers.lakes) {
    const P = L.pts.map(p => [px(X(p[0])), pz(Z(p[1]))]), n = P.length;
    g.beginPath();
    for (let i = 0; i <= n; i++) { const a = P[i % n], b = P[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; i ? g.quadraticCurveTo(a[0], a[1], m[0], m[1]) : g.moveTo(m[0], m[1]); }
    g.fillStyle = '#b9d9de'; g.fill(); g.strokeStyle = 'rgba(96,132,140,0.42)'; g.lineWidth = 1.5; g.stroke();
    const cx = P.reduce((s, p) => s + p[0], 0) / n, cy = P.reduce((s, p) => s + p[1], 0) / n;
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 1.6;
    for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(cx - 14 + k * 5, cy + k * 7); g.quadraticCurveTo(cx - 7 + k * 5, cy + k * 7 - 4, cx + k * 5, cy + k * 7); g.quadraticCurveTo(cx + 7 + k * 5, cy + k * 7 + 4, cx + 14 + k * 5, cy + k * 7); g.stroke(); }
  }
  g.restore();
  // 纸纤维
  for (let i = 0; i < 2600; i++) {
    const x = hash(i) * cw, y = hash(i + 0.37) * ch, a = hash(i + 0.61) * 6.28, l = 6 + hash(i + 0.9) * 16;
    g.strokeStyle = hash(i + 0.2) > 0.5 ? 'rgba(120,100,70,0.05)' : 'rgba(255,255,250,0.10)'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  // 舆图边框
  g.strokeStyle = 'rgba(52,44,38,0.82)'; g.lineWidth = 5; g.strokeRect(mx - 16, my - 16, mw + 32, mh + 32);
  g.lineWidth = 1.4; g.strokeRect(mx - 5, my - 5, mw + 10, mh + 10);
  g.fillStyle = 'rgba(52,44,38,0.8)';
  for (let i = 1; i < 36; i++) { g.fillRect(mx + mw * i / 36 - 0.7, my - 16, 1.4, 11); g.fillRect(mx + mw * i / 36 - 0.7, my + mh + 5, 1.4, 11); }
  for (let i = 1; i < 20; i++) { g.fillRect(mx - 16, my + mh * i / 20 - 0.7, 11, 1.4); g.fillRect(mx + mw + 5, my + mh * i / 20 - 0.7, 11, 1.4); }
  g.fillStyle = 'rgba(52,44,38,0.78)'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = '54px WK, serif'; g.fillText('夷 陵 之 战 舆 图', cw / 2, my - 16 - 62);
  g.font = '26px WK, serif'; g.fillStyle = 'rgba(52,44,38,0.6)'; g.fillText('建安二十四年至章武三年　巴东 · 宜都 · 南郡之间', cw / 2, my + mh + 16 + 44);
  g.textAlign = 'left'; g.strokeStyle = 'rgba(160,118,78,0.8)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(mx, my + mh + 104); g.lineTo(mx + 70, my + mh + 104); g.stroke();
  g.fillText('道路（推测走向）', mx + 84, my + mh + 104);
  g.fillStyle = '#b9d9de'; g.fillRect(mx + 420, my + mh + 96, 70, 16); g.fillStyle = 'rgba(52,44,38,0.6)'; g.fillText('江河（沿今地形走）', mx + 504, my + mh + 104);

  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  // 细纸纹（重复贴在地表）
  const gc = document.createElement('canvas'); gc.width = gc.height = 128; const gg = gc.getContext('2d'), gi = gg.createImageData(128, 128);
  for (let i = 0; i < 128 * 128; i++) { const v = 238 + hash(i * 1.37) * 17; gi.data[i * 4] = gi.data[i * 4 + 1] = gi.data[i * 4 + 2] = v; gi.data[i * 4 + 3] = 255; }
  gg.putImageData(gi, 0, 0); gg.filter = 'blur(0.6px)'; gg.drawImage(gc, 0, 0);
  const grain = new THREE.CanvasTexture(gc); grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshLambertMaterial({ map: tex });
  mat.onBeforeCompile = sh => {
    seasonGround(sh);
    sh.uniforms.uGrain = { value: grain };
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb *= texture2D(uGrain, vMapUv*vec2(54.,34.)).rgb*1.03;').replace('void main() {', 'uniform sampler2D uGrain;\nvoid main() {');
  };
  const sx = 320, sz = 190, geo = new THREE.PlaneGeometry(TW, TH, sx, sz); geo.rotateX(-Math.PI / 2);
  const P = geo.attributes.position;
  for (let i = 0; i < P.count; i++) P.setY(i, groundY(P.getX(i), P.getZ(i)));
  geo.computeVertexNormals();
  const mesh = T.mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = -5; mesh.receiveShadow = true; mesh.castShadow = true; scene.add(mesh);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xf3ebd8 })); far.position.y = -0.3; far.renderOrder = -6; scene.add(far);
  buildDomes(scene); buildCities(scene);
  // 树丛避开城池、河道、湖和沼泽
  const rp = []; for (const r of S.rivers.rivers) for (const p of r.pts) rp.push([X(p[0]), Z(p[1]), (r.w || 0.02) * 100 * 2 + 2.4]);
  for (const L of [...(S.rivers.lakes || []), ...(S.rivers.marsh || [])]) { const cx = L.pts.reduce((a, p) => a + X(p[0]), 0) / L.pts.length, cz = L.pts.reduce((a, p) => a + Z(p[1]), 0) / L.pts.length; let rr = 0; for (const p of L.pts) rr = Math.max(rr, Math.hypot(X(p[0]) - cx, Z(p[1]) - cz)); rp.push([cx, cz, rr + 2]); }
  const pl = Object.values(S.P).filter(p => !p.offmap);
  const blocked = (x, z) => pl.some(p => Math.hypot(p.x - x, p.z - z) < 8) || rp.some(p => Math.hypot(p[0] - x, p[1] - z) < p[2]);
  initAtmos(scene, renderer, amb, sun, { groundY, elevAt, blocked, mapW: MAPW, mapH: MAPH, texW: TW, texH: TH });
}

// 馒头山：圆头，山顶石青，山脚留白
function buildDomes(scene) {
  const pts = [], N = 22;
  for (let i = 0; i <= N; i++) { const a = i / N * Math.PI / 2; const r = Math.sin(a) ** 0.72, y = Math.cos(a) ** 0.85; pts.push(new THREE.Vector2(Math.max(0.001, r * (1 - 0.1 * (1 - y))), y)); }
  pts.reverse(); const geo = new THREE.LatheGeometry(pts, 16);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), top = new THREE.Color(0x7fb3ad), mid = new THREE.Color(0xb7d3cb), bot = new THREE.Color(0xf7f2e4), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y > 0.5) c.lerpColors(mid, top, sst(0.5, 0.95, y)); else c.lerpColors(bot, mid, sst(0.08, 0.5, y)); col.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const list = [], step = 13;
  const near = (x, z, r) => Object.values(S.P).some(p => Math.hypot(p.x - x, p.z - z) < r);
  let k = 0;
  for (let z = -MAPH / 2 + 6; z < MAPH / 2 - 5; z += step) for (let x = -MAPW / 2 + 6; x < MAPW / 2 - 5; x += step) {
    k++;
    const jx = x + (hash(k) - 0.5) * step * 0.8, jz = z + (hash(k + 0.5) - 0.5) * step * 0.8, e = elevAt(jx, jz);
    if (e < 620 || distJ(jx, jz) < 14 || hash(k + 0.77) < 0.25 || near(jx, jz, 13) || Math.abs(jx) > MAPW / 2 - 5 || Math.abs(jz) > MAPH / 2 - 5) continue;
    const big = sst(620, 2000, e), r = 2.4 + big * 2.2 + hash(k + 0.2) * 1.1, hh = r * (0.8 + hash(k + 0.7) * 0.5 + big * 0.3);
    list.push([jx, jz, r, hh, k]);
    const n = hash(k + 0.33) > 0.45 ? 2 : 1;
    for (let j = 0; j < n; j++) { const a = hash(k + j * 0.17) * 6.28, rr = r * (0.45 + hash(k + j * 0.4) * 0.25); list.push([jx + Math.cos(a) * r * 0.95, jz + Math.abs(Math.sin(a)) * r * 0.6 + 0.6, rr, rr * (1.1 + hash(k + j) * 0.5), k + j + 0.5]); }
  }
  const im = new THREE.InstancedMesh(geo, seasonDome(new THREE.MeshLambertMaterial({ vertexColors: true })), list.length); im.castShadow = true;
  const io = new THREE.InstancedMesh(geo, outlineMat(0.045, 0x4a4844), list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), cc = new THREE.Color();
  list.forEach(([x, z, r, hh, id], i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(id) * 6.28);
    m.compose(new THREE.Vector3(x, groundY(x, z) - 0.25, z), q, new THREE.Vector3(r, hh, r));
    im.setMatrixAt(i, m); io.setMatrixAt(i, m);
    const v = 0.94 + hash(id + 0.9) * 0.1; cc.setRGB(v, v + (hash(id + 0.1) - 0.5) * 0.04, v); im.setColorAt(i, cc);
  });
  im.frustumCulled = io.frustumCulled = false;
  scene.add(im, io); T.domes = im; T.domeN = list.length;
}

// Q 版小城
function cityGeo(side, minor) {
  const b = new B(), wall = 0xece3cf, wallD = 0xd6cab0, roof = 0x4f968f, grey = 0x8d8a84, red = 0xc8452f, w = 1.0, hgt = 0.6;
  for (const [x, z, sx, sz] of [[0, w, 2 * w, 0.22], [0, -w, 2 * w, 0.22], [w, 0, 0.22, 2 * w], [-w, 0, 0.22, 2 * w]]) b.box(wall, sx + 0.1, hgt, sz + 0.1, x, hgt / 2, z);
  for (let i = -2; i <= 2; i++) { if (i !== 0) b.box(wall, 0.2, 0.16, 0.26, i * 0.36, hgt + 0.08, w); b.box(wall, 0.2, 0.16, 0.26, i * 0.36, hgt + 0.08, -w); b.box(wall, 0.26, 0.16, 0.2, w, hgt + 0.08, i * 0.36); b.box(wall, 0.26, 0.16, 0.2, -w, hgt + 0.08, i * 0.36); }
  for (const [x, z] of [[w, w], [-w, w], [w, -w], [-w, -w]]) b.cyl(wallD, 0.27, 0.3, hgt + 0.3, x, (hgt + 0.3) / 2, z).cone(grey, 0.34, 0.26, x, hgt + 0.43, z);
  b.box(0xf4eddb, 2 * w - 0.2, 0.06, 2 * w - 0.2, 0, 0.05, 0);
  // 城内小屋
  const hs = minor ? [[-0.35, -0.3, 0.55], [0.4, -0.1, 0.46]] : [[-0.45, -0.35, 0.56], [0.42, -0.42, 0.5], [0.38, 0.22, 0.42]];
  for (const [x, z, s] of hs) b.box(0xf6f0e0, s, 0.62, s * 0.8, x, 0.36, z).cone(grey, s * 0.74, 0.3, x, 0.82, z, [0, Math.PI / 4, 0]);
  // 城门楼：红柱青瓦
  b.box(wallD, 0.96, hgt + 0.1, 0.4, 0, (hgt + 0.1) / 2, w).box(0x4a3a30, 0.34, 0.42, 0.42, 0, 0.21, w + 0.02);
  for (const x of [-0.38, 0, 0.38]) b.cyl(red, 0.07, 0.07, 0.4, x, hgt + 0.3, w + 0.14, null, 6);
  b.box(red, 0.84, 0.36, 0.26, 0, hgt + 0.28, w - 0.04);
  b.box(roof, 1.3, 0.1, 0.62, 0, hgt + 0.5, w).cone(roof, 0.78, 0.36, 0, hgt + 0.72, w, [0, Math.PI / 4, 0], 0.5);
  // 阵营小旗
  b.cyl(0x6a5a48, 0.03, 0.03, 1.2, 0.7, 1.0, -0.6, null, 6);
  return b.geo();
}
// 营寨（猇亭、涿乡这类地方不是城）：一圈木栅、两顶帐、一面旗
function campGeo() {
  const b = new B(), wood = 0xa98a62;
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; if (Math.abs(a - 1.57) < 0.3) continue; b.cyl(wood, 0.09, 0.11, 0.62, Math.cos(a) * 1.0, 0.31, Math.sin(a) * 0.9, null, 5).cone(wood, 0.09, 0.16, Math.cos(a) * 1.0, 0.7, Math.sin(a) * 0.9, null); }
  b.cone(0xf0e7d0, 0.5, 0.7, -0.3, 0.35, -0.15).cone(0xe6dcc2, 0.4, 0.56, 0.42, 0.28, 0.12).cyl(0x6a5a48, 0.03, 0.03, 1.2, 0.7, 1.0, -0.6, null, 6);
  return b.geo();
}
// 小山头（马鞍山）：两个圆头并着，像马鞍
function hillGeo() {
  const b = new B();
  b.hemi([0x8fbdb4, 0xf3ecd8], 0.95, -0.55, 0, 0, 1.0).hemi([0x8fbdb4, 0xf3ecd8], 0.8, 0.6, 0, 0.05, 0.95).hemi([0xa9cdc3, 0xf3ecd8], 0.6, 0.05, 0, 0.1, 0.6);
  return b.geo();
}
function buildCities(scene) {
  for (const p of Object.values(S.P)) {
    if (p.offmap) continue;
    const g = new THREE.Group(), m = mk(p.hill ? hillGeo() : p.camp ? campGeo() : cityGeo(p.side, p.minor), OUT_MID);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.04), new THREE.MeshLambertMaterial({ color: 0xb9b2a2 })); flag.position.set(0.97, 1.4, -0.6); flag.visible = !p.hill;
    g.add(m, flag); g.position.set(p.x, groundY(p.x, p.z) + 0.05, p.z); scene.add(g);
    T.cities.push({ p, g, m, flag, side: undefined, nat: p.minor ? 1.0 : 1.3 });
  }
}
