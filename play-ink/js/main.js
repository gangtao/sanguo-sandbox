import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as W from './world.js';
import { proj, hAt } from './world.js';
import * as S from './sites.js';
import * as QB from './qban.js';
import { makeScenes } from './scenes.js';
import { ARMIES } from './army.js';
import { FXT, updLights } from './fx.js';
import { windU } from './models.js';
import * as M from './models.js';
const Q = new URLSearchParams(location.search);
const D = await (await fetch('guandu.json')).json();
await document.fonts.load('40px WK');
const { RV } = await W.loadWorld('map/');
const V3 = THREE.Vector3, C = THREE.Color;
const lerp = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const sstep = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// ================= 时间轴 =================
const readT = s => 3 + (s ? s.length * 0.2 : 0);
const ACTS = []; let T = 0;
for (const a of D.acts) {
  const A = { ...a, start: T, beats: [] }; let bt = 0;
  a.beats.forEach((b, i) => { const gap = (i + 1 < a.beats.length ? a.beats[i + 1].t - b.t : 8); const dur = Math.max(gap, readT(b.text), b.hold || 0); A.beats.push({ ...b, start: T + bt, dur }); bt += dur; });
  A.dur = bt + 2; T += A.dur; ACTS.push(A);
}
const TOTAL = T, BEATS = ACTS.flatMap(a => a.beats.map(b => ({ ...b, act: a })));
const anchor = (act, t) => { const b = BEATS.find(b => b.act.id === act && b.t === t); if (!b) throw new Error('no beat ' + act + t); return b.start; };

// ================= 场景 =================
const ren = W.makeRenderer(document.getElementById('c'), Q.get('shot'));
const scene = new THREE.Scene();
const VH = () => innerHeight;
const cam = new THREE.PerspectiveCamera(34, innerWidth / VH(), 2, 3e6);
// 全屏地图；镜头的取景中心上移到字幕上方，要看的东西不被字幕挡住
let BAND = 150;
function fitView() { ren.setSize(innerWidth, innerHeight, false); cam.fov = 2 * Math.atan(Math.tan(17 * Math.PI / 180) * (innerHeight + BAND) / innerHeight) * 180 / Math.PI; cam.aspect = innerWidth / (innerHeight + BAND); cam.setViewOffset(innerWidth, innerHeight + BAND, 0, BAND, innerWidth, innerHeight); cam.updateProjectionMatrix(); }
addEventListener('resize', () => { fitBand(); fitView(); });
// 字幕带高度：按全片最长的一条字幕定，整片不变，地图始终在字幕上方
function fitBand() {
  const cap = document.getElementById('cap'), sub = document.getElementById('sub'), qt = cap.querySelector('.qt'), src = cap.querySelector('.src'), q = document.getElementById('q');
  const o = [sub.textContent, qt.textContent, src.textContent, q.style.display]; let mx = 0;
  for (const b of BEATS) { sub.textContent = b.text; qt.textContent = b.quote ? '“' + b.quote + '”' : ''; src.textContent = b.quote && b.src ? D.sources[b.src] : ''; q.style.display = b.quote ? '' : 'none'; mx = Math.max(mx, cap.offsetHeight); }
  [sub.textContent, qt.textContent, src.textContent, q.style.display] = o;
  const bot = document.getElementById('bot').offsetHeight; BAND = Math.min(Math.round(mx + bot + 6), Math.round(innerHeight * .42));
  document.documentElement.style.setProperty('--band', BAND + 'px');
}
fitBand(); fitView();
await W.buildTerrain(scene); W.buildWater(scene, RV);
const { hemi, sun } = W.makeLights(scene);
scene.fog = new THREE.FogExp2('#f1e9d6', 1e-9);
const post = W.makePost(ren);
const P = D.places;
if (Q.get('town')) S.towns(scene, P); // Q 版水墨版不画实景村落田地
const SITES = {}; // Q 版水墨版不做实景近景，只用舆图和 Q 版人物讲故事

// ---------- 地图文字：地名印在地面上（像舆图），部队用浮动色牌 ----------
function textTex(txt, { size = 64, color = '#f2e6cc', bg = null, pad = 14, border = null } = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = `${size}px WK`;
  const w = Math.ceil(x.measureText(txt).width) + pad * 2, h = size + pad * 2; c.width = w; c.height = h; x.font = `${size}px WK`;
  if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect(2, 2, w - 4, h - 4, 8); x.fill(); if (border) { x.strokeStyle = border; x.lineWidth = 3; x.stroke(); } }
  x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(txt, pad, h / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { t, aspect: w / h };
}
// 地面字：墨色字加浅色描边；城池前面画城郭方框（按控制方着色）
function groundTex(txt, { size = 96, color = '#24180e', halo = 'rgba(246,236,210,.95)', glyph = null, spacing = 0 } = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), font = `${size}px WK`; x.font = font;
  const chs = [...txt], cw = chs.map(ch => x.measureText(ch).width), sp = spacing * size;
  const tw = cw.reduce((a, b) => a + b, 0) + sp * (chs.length - 1), gw = glyph ? size * 1.0 : 0, pad = size * .22;
  const w = Math.ceil(tw + gw + pad * 2), h = Math.ceil(size * 1.36); c.width = w; c.height = h; x.font = font; x.textBaseline = 'middle'; x.lineJoin = 'round';
  let gx = 0;
  if (glyph) {
    const s = size * .6; gx = pad + s / 2; const cy = h / 2;
    x.lineWidth = size * .2; x.strokeStyle = halo; x.strokeRect(gx - s / 2, cy - s / 2, s, s);
    x.fillStyle = glyph; x.fillRect(gx - s / 2, cy - s / 2, s, s);
    x.lineWidth = size * .07; x.strokeStyle = '#1a120c'; x.strokeRect(gx - s / 2, cy - s / 2, s, s);
    x.fillStyle = '#1a120c'; x.fillRect(gx - s * .13, cy - s * .13, s * .26, s * .26);
  }
  const xs = []; let px = pad + gw; for (let i = 0; i < chs.length; i++) { xs.push(px); px += cw[i] + sp; }
  x.lineWidth = size * .2; x.strokeStyle = halo; chs.forEach((ch, i) => x.strokeText(ch, xs[i], h / 2 + size * .04));
  x.fillStyle = color; chs.forEach((ch, i) => x.fillText(ch, xs[i], h / 2 + size * .04));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return { t, aspect: w / h, off: glyph ? (w / 2 - gx) / h : 0 };
}
const B = W.bounds();
function placeXZ(id) { const p = P[id]; let [x, z] = proj(p.lon, p.lat); x = cl(x, B.x0 + 5000, B.x1 - 5000); z = cl(z, B.z0 + 5000, B.z1 - 5000); return [x, z]; }
const PLANE = new THREE.PlaneGeometry(1, 1);
const GL = []; // 地面字
function groundLabel(txt, x, z, o) {
  const { t, aspect, off } = groundTex(txt, o);
  const m = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: true, depthWrite: false, fog: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 8;
  const g = new THREE.Group(); g.add(m); g.position.set(x, hAt(x, z) + 20, z); scene.add(g);
  const L = { g, m, aspect, off, x, z, k: o.k, pri: o.pri, minD: o.minD ?? 0, maxD: o.maxD ?? 1e9, focus: o.focus, rect: null, op: 1, icon: o.icon || null, name: txt };
  GL.push(L); return L;
}
const SIDEC = { cao: '#c2402f', yuan: '#d6aa40', liu: '#4f8a80' };
const MINOR = ['yuanwu', 'gushi', 'ji', 'huojia', 'aocang'];
// 远景城池模型：真实城池只有几百米，远看会消失，所以远景放一座按镜头距离放大的城池（城墙、角楼、城门、官署、民居、旗），推近后换回真实大小
let cseed = 7; const CR = () => (cseed = cseed * 16807 % 2147483647) / 2147483647;
function cityIconGeo(side, big) { // Q 版城池：矮胖城墙、圆角楼、大城门楼，青瓦红柱
  const E = '#eadcbc', ED = '#d8c49c', T = '#3f5f5c', PL = '#f6eedc', RD = '#b8402f', wh = big ? .5 : .42, th = .3, p = [M.cyl(1.55, 1.6, .06, 0, .03, 0, '#e4d8b8', 24)];
  p.push(M.box(2.1, wh, th, 0, wh / 2, -1, E), M.box(2.1, wh, th, 0, wh / 2, 1, E), M.box(th, wh, 2.1, -1, wh / 2, 0, E), M.box(th, wh, 2.1, 1, wh / 2, 0, E));
  for (let i = -3; i <= 3; i++) for (const [x, z, rx] of [[i * .28, -1, 1], [i * .28, 1, 1], [-1, i * .28, 0], [1, i * .28, 0]]) p.push(M.box(rx ? .14 : .32, .1, rx ? .32 : .14, x, wh + .05, z, ED));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.push(M.cyl(.27, .3, wh + .22, x, (wh + .22) / 2, z, ED, 12), M.cone(.36, .34, x, wh + .39, z, T, 12));
  const gt = [[0, 1], ...(big ? [[0, -1]] : [])];
  for (const [x, z] of gt) { const y0 = wh + .02; p.push(M.box(.7, wh + .04, .46, x, (wh + .04) / 2, z, ED), M.box(.08, .3, .08, x - .24, y0 + .15, z + .14, RD), M.box(.08, .3, .08, x + .24, y0 + .15, z + .14, RD), M.box(.56, .26, .3, x, y0 + .13, z, PL), M.cone(.6, .3, x, y0 + .44, z, T, 4), M.box(.2, .3, .06, x, .15, z + .24, '#3a2e26')); }
  p.push(M.box(.8, .32, .6, 0, .16, -.25, PL), M.cone(.62, .34, 0, .49, -.25, T, 4));
  for (const [x, z] of [[-.5, .3], [.5, .35], [-.55, -.55], [.55, -.6]]) p.push(M.box(.3, .2, .26, x, .1, z, PL), M.cone(.27, .18, x, .29, z, '#6a5a4e', 4));
  p.push(M.box(.04, .9, .04, .95, .45 + wh, -.95, '#3a2a1a'), M.box(.03, .32, .44, .95, .7 + wh, -.73, SIDEC[side] || '#8a7a60'));
  return M.merge(p.filter(Boolean));
}
// Q 版山：圆头“馒头山”，山顶石青，山脚留白；成组摆在太行山、嵩山一带
function qPeak(r, h, seed) {
  const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14, y = u * h, w = r * Math.pow(1 - u, .55) * (1 + .06 * Math.sin(u * 9 + seed)); pts.push(new THREE.Vector2(Math.max(w, .001), y)); }
  const g = new THREE.LatheGeometry(pts, 20), pos = g.attributes.position, col = [], c = new THREE.Color(), lo = new THREE.Color('#ece3cc'), mid = new THREE.Color('#a9b9a6'), top = new THREE.Color('#5d8783');
  for (let i = 0; i < pos.count; i++) { const u = pos.getY(i) / h; c.copy(lo).lerp(mid, Math.min(1, u * 1.8)).lerp(top, Math.max(0, u * 1.6 - .6)); col.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
{
  const mtMat = W.inkMat(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: W.GRAD }), 1), parts = [];
  let sd = 3; const rr = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const range = (a, b, n, rk) => { for (let i = 0; i < n; i++) { const u = i / (n - 1), lo = lerp(a[0], b[0], u) + (rr() - .5) * .12, la = lerp(a[1], b[1], u) + (rr() - .5) * .1, [x, z] = proj(lo, la), r = rk * (.7 + rr() * .6); const g = qPeak(r, r * (1 + rr() * .5), i).translate(x, hAt(x, z) - r * .05, z); parts.push(g); } };
  range([113.85, 36.45], [113.3, 35.25], 13, 9000);   // 太行山
  range([113.55, 36.3], [113.05, 35.35], 9, 7000);
  range([112.95, 34.55], [113.25, 34.4], 5, 8000);    // 嵩山
  range([112.95, 34.85], [113.3, 34.85], 4, 5500);    // 邙山（洛阳以北，示意）
  const m = new THREE.Mesh(M.merge(parts), mtMat); m.castShadow = true; m.receiveShadow = true; scene.add(m);
}
const cityMat = W.inkMat(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: W.GRAD }), 1);
const ICONS = [];
for (const id in P) {
  if (id.startsWith('_')) continue;
  const p = P[id], [x, z] = placeXZ(id), big = ['xu', 'ye'].includes(id), minor = !!p.minor || MINOR.includes(id), site = !!SITES[id];
  const name = p.offmap ? (p.offmap === 'east' ? p.name + ' →' : p.name + ' ↓') : p.name;
  let icon = null;
  if (!p.offmap && !['wuchao', 'gushi'].includes(id)) { const half = (S.TOWN[id] ?? 140) || 200, g = new THREE.Mesh(cityIconGeo(p.side, big), cityMat); g.castShadow = true; g.position.set(x, hAt(x, z), z); scene.add(g); icon = { g, half, k: big ? .019 : minor ? .011 : .015 }; ICONS.push(icon); }
  groundLabel(name, x, z, { size: 96, icon, k: big ? .04 : minor ? .026 : .033, pri: big ? 70 : minor ? 40 : site ? 65 : 55, minD: site ? 2600 : 1500, maxD: minor ? 160000 : 1e9, focus: { x, z, d: big ? 3200 : site ? 3600 : 1800 } });
}
for (const [k, lo, la] of [['河（汉代故道）', 113.62, 35.05], ['济水', 114.65, 35.14], ['官渡水', 114.5, 34.71], ['太行山', 113.55, 35.95], ['嵩山', 113.05, 34.45], ['圃田泽', 113.82, 34.77], ['颍水', 113.4, 34.27]]) {
  const [x, z] = proj(lo, la), mt = k.endsWith('山');
  groundLabel(k, x, z, { size: 96, color: mt ? '#3a2a18' : '#1d4a66', halo: mt ? 'rgba(236,222,190,.85)' : 'rgba(225,236,240,.85)', spacing: .5, k: .026, pri: 20, minD: 12000 });
}
// ---------- 汉代大道（走向为学界推测的近似） ----------
const ROADS = [['xu', 'zhongmu', 'guandu'], ['xingyang', 'zhongmu'], ['xingyang', 'aocang'], ['guandu', 'yangwu', 'yuanwu', 'huojia', 'ji', 'ye'], ['yangwu', 'gushi', 'yanjin', 'ji'], ['guandu', 'suanzao', 'baima', 'liyang', 'ye'], ['gushi', 'wuchao', 'suanzao'], ['yanjin', 'baima']];
const roadU = { w: { value: 100 }, op: { value: 1 }, lit: { value: 1 } };
{
  const pa = [], nr = [], sd = [], idx = []; let vi = 0;
  for (const r of ROADS) {
    const pts = r.map(id => placeXZ(id)), line = [];
    for (let i = 0; i + 1 < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(L / 150)); for (let j = 0; j < n; j++) { const u = j / n, w = Math.sin(u * Math.PI) * L * .03 * Math.sin(u * 9 + i); line.push([lerp(ax, bx, u) - (bz - az) / L * w, lerp(az, bz, u) + (bx - ax) / L * w]); } }
    line.push(pts[pts.length - 1]);
    line.forEach(([x, z], i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], nx = -(b[1] - a[1]), nz = b[0] - a[0], l = Math.hypot(nx, nz) || 1;
      for (const s of [-1, 1]) { pa.push(x, hAt(x, z) + 6, z); nr.push(nx / l, 0, nz / l); sd.push(s); }
      if (i) { const o = vi + (i - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    });
    vi += line.length * 2;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); g.setAttribute('nrm', new THREE.Float32BufferAttribute(nr, 3)); g.setAttribute('sd', new THREE.Float32BufferAttribute(sd, 1)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: roadU,
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nattribute vec3 nrm;attribute float sd;uniform float w;varying float vS;void main(){vS=sd;vec3 p=position+nrm*sd*w;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: '#include <logdepthbuf_pars_fragment>\nuniform float op,lit;varying float vS;void main(){\n#include <logdepthbuf_fragment>\nfloat e=abs(vS);gl_FragColor=vec4(mix(vec3(.30,.21,.12),vec3(.14,.09,.05),smoothstep(.55,1.,e))*lit,.8*op);}' });
  const m = new THREE.Mesh(g, mat); m.renderOrder = 3; m.frustumCulled = false; scene.add(m);
}
// 粮草囤积地：远景放大的粮囤模型和标牌，按剧情时间出现
const GRAIN = [
  { id: 'wuchao', name: '乌巢 袁军粮屯　车万余乘', side: 'yuan', t0: anchor('supply', 22), t1: anchor('wuchao', 60) + 4 },
  { id: 'gushi', name: '故市 袁军辎重', side: 'yuan', t0: anchor('supply', 0), t1: anchor('collapse', 20) },
  { id: 'xu', name: '许 曹军屯田粮', side: 'cao', t0: 0, t1: 1e9 },
  { id: 'ye', name: '邺 袁绍根本', side: 'yuan', t0: 0, t1: 1e9 },
];
const grainGeo = M.merge([M.granary().translate(-4, 0, -2), M.granary().translate(4, 0, -2), M.granary().translate(0, 0, 4), M.box(16, .4, 14, 0, .2, 0, '#8a7454')]);
const GR = [];
for (const g of GRAIN) {
  const [x, z] = placeXZ(g.id), m = new THREE.Mesh(grainGeo, cityMat); m.position.set(x, hAt(x, z), z); m.visible = false; scene.add(m);
  GR.push({ ...g, x, z, m });
}
// 浮动色牌（部队、主将、阵线）：DOM 元素，可点
const labs = document.getElementById('labs'), CH = [];
function chip(html, cls, pri, o) {
  const el = document.createElement('div'); el.className = 'lb ' + cls; el.innerHTML = html; labs.appendChild(el);
  el.style.display = 'block'; const w = el.offsetWidth, h = el.offsetHeight; el.style.display = 'none';
  const c = { el, w, h, pri, ...o, on: false }; el.onclick = e => { e.stopPropagation(); const f = c.focus(); if (f) focusOn(f); }; CH.push(c); return c;
}
for (const k in SITES) for (const mk of (SITES[k].marks || [])) chip(mk.name, 'tag ' + mk.side, 95, { mark: mk, focus: () => ({ x: mk.x, z: mk.z, d: 220 }) });
// 图外：青州（袁谭）在东北，臧霸从琅琊北上入青州，都在地图东框以外，贴在东框上用箭头示意
const EDGE = [{ html: '青州　袁谭据守 ▶<i>图外东北约三百公里</i>', side: 'yuan', ll: [115.2, 36.25] }, { html: '臧霸　自琅琊北上入青州 ▶<i>图外以东</i>', side: 'cao', ll: [115.2, 35.35] }];
for (const E of EDGE) { const [x, z] = proj(...E.ll); E.x = x; E.z = z; E.t0 = anchor('prologue', 26); E.c = chip(E.html, 'tok tag ' + E.side, 90, { edge: E, focus: () => ({ x, z, d: 160000 }) }); }
for (const G of GR) G.c = chip(G.name, 'grain', 75, { grain: G, focus: () => ({ x: G.x, z: G.z, d: 4000 }) });
for (const k in SITES) for (const [key, name, side, until] of (SITES[k].tags || [])) {
  const army = SITES[k].armies[key];
  chip(name, 'tag ' + side, 100, { army, until, focus: () => ({ get: t => army.center(t), d: 160, follow: true }) });
}
// ---------- 兵牌（宏观层） ----------
const SIDE = { cao: '#b8362a', yuan: '#c9a040', liu: '#3f7a72' };
const woodM = new THREE.MeshStandardMaterial({ color: '#6a4a2e', roughness: .7 });
const flagMs = {}; for (const s in SIDE) flagMs[s] = new THREE.MeshStandardMaterial({ color: SIDE[s], roughness: .8, side: THREE.DoubleSide, transparent: true });
// 远景兵牌改为放大的小军阵：步骑小人、旌旗，主将带麾盖；人数按兵力多少。推近后由真实比例的军队接替
const CAV = { guanyu: 1, wenchou: 1, liubei: .6, xuhuang: .5, caohong: .3, cao_main: .3, zhanghe: .2, yanliang: .3 };
const tokMat = M.vcMat({ transparent: true });
function makeToken(id, def) {
  const U = QB.makeUnit(id, def), g = new THREE.Group(); g.add(U.g); g.rotation.order = 'YXZ'; g.visible = false; scene.add(g); // 外层朝镜头并后仰，俯视时也能看到 Q 版人物的脸
  g.userData = { flags: [], mats: [], jings: [], U };
  const ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: SIDEC[def.side], transparent: true, depthTest: true, depthWrite: false, fog: false, toneMapped: false }));
  ring.renderOrder = 1; ring.userData.r = 2.6; scene.add(ring); g.userData.ring = ring; // 圈贴在脚下地面，被人物挡住而不是压在人物上
  g.userData.chip = chip(def.name + (def.note ? '<i>' + def.note + '</i>' : ''), 'tok ' + def.side, id.endsWith('_main') ? 85 : 80, { tok: id, focus: () => ({ get: t => { const s = tokenState(id, t); return s.pos; }, d: 22000, follow: true }) });
  return g;
}
const PXZ = {}; for (const k in P) if (P[k] && P[k].lon) PXZ[k] = placeXZ(k);
const TOK = {}; for (const id in D.tokens) TOK[id] = makeToken(id, D.tokens[id]);
QB.atlasTex.needsUpdate = true;
const EV = {}; for (const id in D.tokens) EV[id] = [];
for (const b of BEATS) for (const m of (b.moves || [])) { const t0 = b.start + (m.delay || 0), dur = m.fast ? 4 : m.slow ? 9 : 6; EV[m.id].push({ ...m, t0, t1: t0 + (m.to ? dur : 1), actEnd: b.act.start + b.act.dur }); }
for (const id in EV) EV[id].sort((a, b) => a.t0 - b.t0);
function tokenState(id, t) {
  const def = D.tokens[id];
  let pos = def.start ? placeXZ(def.start) : null, vis = !!def.start, side = def.side, alpha = vis ? 1 : 0, moving = null;
  for (const e of EV[id]) {
    if (e.t0 > t) break;
    if (e.at) { pos = placeXZ(e.at); vis = true; alpha = cl((t - e.t0) / 1); }
    if (e.gone) { alpha = 1 - cl((t - e.t0) / 1.2); if (alpha <= 0) vis = false; }
    if (e.side) side = e.side;
    if (e.to && pos) { const to = placeXZ(e.to), k = e.stop || 1, tgt = [lerp(pos[0], to[0], k), lerp(pos[1], to[1], k)], u = ease(cl((t - e.t0) / (e.t1 - e.t0))); if (u < 1) moving = { from: pos.slice(), to: tgt }; pos = [lerp(pos[0], tgt[0], u), lerp(pos[1], tgt[1], u)]; }
  }
  return { pos, vis, side, alpha, moving };
}
// ---------- 行军箭头 ----------
const arrows = [];
for (const id in EV) {
  let pos = D.tokens[id].start ? placeXZ(D.tokens[id].start) : null;
  for (const e of EV[id]) {
    if (e.at) pos = placeXZ(e.at);
    if (!(e.to && pos)) continue;
    const to = placeXZ(e.to), k = e.stop || 1, tgt = [lerp(pos[0], to[0], k), lerp(pos[1], to[1], k)], len = Math.hypot(tgt[0] - pos[0], tgt[1] - pos[1]);
    if (len > 3000) {
      const side = D.tokens[id].side;
      const mid = new V3((pos[0] + tgt[0]) / 2, 0, (pos[1] + tgt[1]) / 2), nrm = new V3(-(tgt[1] - pos[1]), 0, tgt[0] - pos[0]).normalize().multiplyScalar(len * .12 * (e.bank === 'north' ? -1 : 1));
      const curve = new THREE.QuadraticBezierCurve3(new V3(pos[0], 0, pos[1]), mid.add(nrm), new V3(tgt[0], 0, tgt[1]));
      const N = 80, Pp = curve.getSpacedPoints(N), pa = [], idx = [], uv = [], ww = 700;
      for (let i = 0; i <= N; i++) {
        const a = Pp[Math.max(0, i - 1)], b = Pp[Math.min(N, i + 1)], nx = -(b.z - a.z), nz = b.x - a.x, l = Math.hypot(nx, nz) || 1, f = i / N, wd = (f > .9 ? (1 - f) / .1 * 2.2 : 1.0) * ww * (e.night ? .7 : 1);
        for (const s of [-1, 1]) { const x = Pp[i].x + nx / l * wd * s, z = Pp[i].z + nz / l * wd * s; pa.push(x, hAt(x, z) + 120, z); uv.push(f, s < 0 ? 0 : 1); }
        if (i) { const o = (i - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
      const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { col: { value: new C(e.night ? '#e0e8ff' : SIDE[side]) }, prog: { value: 0 }, op: { value: 0 }, dash: { value: e.night ? 1 : 0 } },
        vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);\n#include <logdepthbuf_vertex>\n}',
        fragmentShader: '#include <logdepthbuf_pars_fragment>\nuniform vec3 col;uniform float prog,op,dash;varying vec2 vU;void main(){\n#include <logdepthbuf_fragment>\nif(vU.x>prog)discard;float e=1.-abs(vU.y-.5)*2.;float d=dash>.5?step(.5,fract(vU.x*24.)):1.;gl_FragColor=vec4(col*1.1,op*(.55+.35*e)*d);}' });
      const m = new THREE.Mesh(g, mat); m.renderOrder = 5; scene.add(m); arrows.push({ m, e });
    }
    pos = tgt;
  }
}

// ---------- 部队地面色块：中景时一眼看出部队在哪、朝哪走 ----------
const fpTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = 'rgba(255,255,255,.6)'; x.fillRect(6, 6, 116, 116); x.strokeStyle = '#fff'; x.lineWidth = 10; x.strokeRect(6, 6, 116, 116); x.lineWidth = 14; x.lineJoin = 'round'; x.beginPath(); x.moveTo(34, 48); x.lineTo(64, 82); x.lineTo(94, 48); x.stroke(); return new THREE.CanvasTexture(c); })();
const FP = [];
for (const a of ARMIES) {
  if (!a.side || a.n < 12) continue;
  const m = new THREE.Mesh(PLANE, new THREE.MeshBasicMaterial({ map: fpTex, color: SIDEC[a.side], transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 6; const g = new THREE.Group(); g.add(m); g.visible = false; scene.add(g);
  FP.push({ a, g, m, w: a.cols * a.sp, d: a.rows * a.sp * (a.rider ? 1.7 : 1) });
}
// 阵线：两军连营范围，中远景画在地上
const FRONTS = [];
for (const k in SITES) for (const f of (SITES[k].fronts || [])) {
  const pts = f.pts, pa = [], nr = [], sd = [], idx = [];
  pts.forEach(([x, z], i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], nx = -(b[1] - a[1]), nz = b[0] - a[0], l = Math.hypot(nx, nz) || 1; for (const s of [-1, 1]) { pa.push(x, hAt(x, z) + 10, z); nr.push(nx / l, 0, nz / l); sd.push(s); } if (i) { const o = (i - 1) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pa, 3)); g.setAttribute('nrm', new THREE.Float32BufferAttribute(nr, 3)); g.setAttribute('sd', new THREE.Float32BufferAttribute(sd, 1)); g.setIndex(idx);
  const u = { w: { value: 200 }, op: { value: 0 }, col: { value: new C(SIDEC[f.side]) } };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: u,
    vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nattribute vec3 nrm;attribute float sd;uniform float w;varying float vS;void main(){vS=sd;vec3 p=position+nrm*sd*w;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: '#include <logdepthbuf_pars_fragment>\nuniform vec3 col;uniform float op;varying float vS;void main(){\n#include <logdepthbuf_fragment>\nfloat e=abs(vS);gl_FragColor=vec4(col,op*mix(.35,.95,smoothstep(.6,.9,e)));}' });
  const m = new THREE.Mesh(g, mat); m.renderOrder = 5; m.frustumCulled = false; scene.add(m);
  const mid = pts[Math.floor(pts.length / 2)], c = chip(f.name, 'front ' + f.side, 90, { focus: () => ({ x: mid[0], z: mid[1], d: 9000 }) });
  FRONTS.push({ ...f, m, u, mid, c });
}

// ---------- 镜头 ----------
// 宏观镜头（米）；战场镜头由各战场提供
const MAPSHOT = {
  all: { ll: [114.12, 35.1], d: 640000, pitch: 1.05, yaw: 0 },
  wide: { ll: [114.15, 35.05], d: 200000, pitch: .9, yaw: -.12 },
  wide_east: { ll: [114.7, 34.95], d: 240000, pitch: .95, yaw: -.15 },
  river: { ll: [114.4, 35.38], d: 95000, pitch: .7, yaw: -.25 },
};
const SHOTS = [];
let first = true;
for (const b of BEATS) {
  let m = first ? 'all' : b.map; first = false; if (!m) continue;
  if (m.startsWith('field:')) { const id = m.slice(6); if (SITES[id]) continue; const [x, z] = placeXZ(id); SHOTS.push({ t: b.start, x, z, d: 26000, pitch: .62, yaw: -.25 }); continue; }
  const s = MAPSHOT[m]; const [x, z] = proj(...s.ll); SHOTS.push({ t: b.start, x, z, d: s.d, pitch: s.pitch, yaw: s.yaw });
}
const lastMap = t => { let m = 'all'; for (const b of BEATS) { if (b.start > t + 1e-6) break; if (b.map) m = b.map; } return m; };
for (const k in SITES) for (const s of SITES[k].shots) if (lastMap(s.t) === 'field:' + k) SHOTS.push({ ...s, site: k });
// 宏观幕：镜头跟着最长的一段行军走，走完回到全局
{
  const mapShotAt = t => { let r = null; for (const s of SHOTS) if (s.t <= t && !s.site) r = s; return r; };
  const add = [];
  for (const b of BEATS) {
    if (lastMap(b.start).startsWith('field:')) continue;
    let best = null;
    for (const id in EV) for (const e of EV[id]) {
      if (!e.to || e.t0 < b.start - .01 || e.t0 >= b.start + b.dur) continue;
      const p0 = tokenState(id, e.t0).pos, p1 = tokenState(id, e.t1).pos; if (!p0 || !p1) continue;
      const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (len > 20000 && (!best || len > best.len)) best = { e, id, len };
    }
    if (!best) continue;
    const base = mapShotAt(b.start); if (!base) continue;
    add.push({ t: best.e.t0 + .2, tok: best.id, d: cl(best.len * 1.3, 35000, 160000), pitch: .85, yaw: base.yaw });
    if (best.e.t1 + 4 < b.start + b.dur) add.push({ ...base, t: best.e.t1 + 1.5 });
  }
  SHOTS.push(...add);
}
// 名场面戏台：镜头推近看 Q 版人物演出，演完回到原来的镜头
const endOf = id => { const a = ACTS.find(a => a.id === id); return a.start + a.dur; };
const VG = makeScenes(scene, { anchor, endOf, placeXZ });
for (const V of VG.list) {
  const base = SHOTS.filter(s => s.t <= V.t1 + 1e-6).sort((a, b) => a.t - b.t).pop();
  for (let i = SHOTS.length - 1; i >= 0; i--) if (SHOTS[i].t > V.t0 - .5 && SHOTS[i].t <= V.t1) SHOTS.splice(i, 1);
  SHOTS.push({ t: V.t0, x: V.x - Math.sin(V.yaw) * 1.4 * V.s, z: V.z - Math.cos(V.yaw) * 1.4 * V.s, d: V.d, pitch: .34, yaw: V.yaw, yo: V.y - hAt(V.x, V.z) + .8 * V.s, vg: 1 });
  if (base && !SHOTS.some(s => s.t > V.t1 && s.t < V.t1 + 1.5)) SHOTS.push({ ...base, t: V.t1 });
}
{ const [x, z] = proj(114.8, 35.75), t = anchor('prologue', 26); SHOTS.push({ t: t + 3, x, z, d: 330000, pitch: 1.0, yaw: 0 }); } // 镜头东移，带出图外的青州、臧霸
SHOTS.sort((a, b) => a.t - b.t);
function shotPos(s, t) { if (s.tok) { const p = tokenState(s.tok, t).pos; if (p) return p; } if (s.dyn) { const [x, z] = SITES[s.site].armies[s.dyn].center(t); return [x, z]; } return [s.x, s.z]; }
const tgt = new V3();
const LOOK = Q.get('look') ? Q.get('look').split(',') : null; // 调试：?look=部队id,距离
function camAt(t) {
  let i = 0; while (i + 1 < SHOTS.length && SHOTS[i + 1].t <= t) i++;
  const cur = SHOTS[i], prev = i ? SHOTS[i - 1] : cur;
  const [x1, z1] = shotPos(cur, t), [x0, z0] = shotPos(prev, Math.min(t, cur.t));
  const dist = Math.hypot(x1 - x0, z1 - z0), big = Math.max(cur.d, prev.d);
  const dur = cur.cut ? .01 : cl(1.6 + Math.log10(Math.max(1, Math.max(cur.d, prev.d) / Math.min(cur.d, prev.d))) * .9 + (dist > big ? 1 : 0), 1.6, 4.5);
  const u = ease(cl((t - cur.t) / dur));
  const drift = (s, tt) => s.dyn || s.tok ? 1 : 1 - .12 * sstep(0, 16, tt - s.t); // 镜头在一个画面里缓缓推近
  let d = Math.exp(lerp(Math.log(prev.d * drift(prev, t)), Math.log(cur.d * drift(cur, t)), u));
  if (dist > big * .8 && big > 5000) d *= 1 + Math.sin(u * Math.PI) * (dist / big) * .9; // 远距离转场先拉高再落下
  const x = lerp(x0, x1, u), z = lerp(z0, z1, u), pitch = lerp(prev.pitch, cur.pitch, u);
  let yaw = lerp(prev.yaw, cur.yaw, u) + Math.sin(t * .04) * .05 * (d > 20000 ? 1 : .4);
  tgt.set(x, hAt(x, z) + lerp(prev.yo || 0, cur.yo || 0, u), z);
  cam.near = Math.max(30, d * .02); cam.far = d * 6 + 300000; cam.updateProjectionMatrix();
  cam.position.set(x + Math.sin(yaw) * Math.cos(pitch) * d, tgt.y + Math.sin(pitch) * d, z + Math.cos(yaw) * Math.cos(pitch) * d);
  if (LOOK) { const s = tokenState(LOOK[0], t); if (s.pos) { const D = +LOOK[1]; tgt.set(s.pos[0], hAt(s.pos[0], s.pos[1]), s.pos[1]); cam.position.set(tgt.x + Math.sin(.3) * Math.cos(.5) * D, tgt.y + Math.sin(.5) * D, tgt.z + Math.cos(.3) * Math.cos(.5) * D); cam.near = D * .02; cam.far = D * 6 + 3e5; cam.updateProjectionMatrix(); } }
  const gy = hAt(cam.position.x, cam.position.z) + (d < 40 ? .6 : 3); if (cam.position.y < gy) cam.position.y = gy;
  cam.lookAt(tgt);
}
// 自由镜头：拖动、滚轮或双指缩放后改为手动，点“回到自动镜头”恢复
const ctl = new OrbitControls(cam, ren.domElement); ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * .49; ctl.minDistance = 8; ctl.maxDistance = 9e5; ctl.zoomSpeed = 1.4; ctl.enabled = true;
let free = false;
let touching = false, focus = null;
const goFree = () => { if (!free) { free = true; ctl.target.copy(tgt); document.getElementById('fc').hidden = false; } };
ctl.addEventListener('start', () => touching = true); ctl.addEventListener('end', () => touching = false);
let dragged = false, wheelT = 0;
ren.domElement.addEventListener('wheel', () => { wheelT = performance.now(); goFree(); focus = null; }, { passive: true });
ctl.addEventListener('change', () => { if (touching && dragged) { goFree(); focus = null; } });
document.getElementById('fc').onclick = () => { free = false; focus = null; document.getElementById('fc').hidden = true; };
// 点击：推近并跟随。f = {get(t)->[x,z]} 或 {x,z}，d 为目标距离
function focusOn(f) {
  const get = f.get || (() => [f.x, f.z]); if (!get(now)) return;
  goFree();
  const dir = cam.position.clone().sub(ctl.target).normalize(), pitch = cl(Math.asin(cl(dir.y, -1, 1)), .42, 1.1), yaw = Math.atan2(dir.x, dir.z);
  focus = { get, d: f.d, follow: !!f.follow, s: performance.now(), t0: ctl.target.clone(), d0: cam.position.distanceTo(ctl.target), dir: new V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)) };
}
const pv = new V3();
function scr(v) { pv.copy(v).project(cam); if (pv.z > 1 || pv.z < -1) return null; return [(pv.x + 1) / 2 * innerWidth, (1 - pv.y) / 2 * VH()]; }
let pd = null;
ren.domElement.addEventListener('pointerdown', e => { pd = [e.clientX, e.clientY, performance.now()]; dragged = false; });
ren.domElement.addEventListener('pointermove', e => { if (pd && Math.hypot(e.clientX - pd[0], e.clientY - pd[1]) > 6) dragged = true; });
ren.domElement.addEventListener('pointerup', e => { if (!pd) return; const [x0, y0, t0] = pd; pd = null; if (Math.hypot(e.clientX - x0, e.clientY - y0) > 6 || performance.now() - t0 > 500) return; pick(e.clientX, e.clientY); });
function pick(px, py) { 
  let best = null, bd = 44;
  const tryP = (v, f) => { const s = scr(v); if (!s) return; const d = Math.hypot(s[0] - px, s[1] - py); if (d < bd) { bd = d; best = f; } };
  for (const F of FP) if (F.g.visible) tryP(F.g.position, () => ({ get: t => F.a.center(t), d: cl(Math.max(F.w, F.d) * 2.6, 90, 900), follow: true }));
  for (const id in TOK) if (TOK[id].visible) tryP(TOK[id].position, () => TOK[id].userData.chip.focus());
  if (!best) for (const L of GL) { const r = L.rect; if (r && px >= r[0] && px <= r[2] && py >= r[1] && py <= r[3]) { best = () => L.focus; break; } }
  if (best) focusOn(best());
}

// ---------- 天光 ----------
const actAt = t => { const i = ACTS.findIndex(a => t < a.start + a.dur); return i < 0 ? ACTS.length - 1 : i; };
const tmpC = new C();
function lightAt(t, focus, dist) {
  const ai = actAt(t), a = ACTS[ai], prev = ACTS[Math.max(0, ai - 1)];
  const u = ease(cl((t - a.start) / 4)), A = W.LIGHTS[prev.light], Bx = W.LIGHTS[a.light];
  hemi.intensity = lerp(A.hi, Bx.hi, u); sun.intensity = lerp(A.si, Bx.si, u);
  hemi.color.set(A.hc).lerp(tmpC.set(Bx.hc), u); hemi.groundColor.set(A.gc).lerp(tmpC.set(Bx.gc), u); sun.color.set(A.sc).lerp(tmpC.set(Bx.sc), u);
  const d = new V3(...A.d).lerp(new V3(...Bx.d), u).normalize();
  const ext = cl(dist * 1.1, 150, 300000);
  sun.castShadow = dist < 40000;
  sun.position.copy(focus).addScaledVector(d, ext * 3); sun.target.position.copy(focus);
  const sc = sun.shadow.camera; sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.near = ext * .5; sc.far = ext * 6; sc.updateProjectionMatrix();
  scene.background = new C(A.sky0).lerp(tmpC.set(Bx.sky0), u);
  scene.fog.color.set(A.fog).lerp(tmpC.set(Bx.fog), u);
  scene.fog.density = 1.4 / (dist * 9 + 9000) * (a.light === 'dark' ? 1.6 : 1);
  post.mat.uniforms.grade.value = lerp(A.grade, Bx.grade, u);
}

// ---------- 界面 ----------
const $ = s => document.querySelector(s), tl = $('#tl');
const DATES = { prologue: '建安四年', liubei: '四年末', baima_siege: '五年二月', baima_relief: '四月', regroup: '四至七月', standoff: '八月', supply: '九月', wuchao: '十月', epilogue: '五年冬' };
const SEGS = ACTS.map(a => { const d = document.createElement('div'); d.className = 'seg'; d.style.left = (a.start / TOTAL * 100) + '%'; d.style.width = (a.dur / TOTAL * 100) + '%'; d.title = a.title + '（' + a.date + '）'; tl.appendChild(d); return d; });
const DTS = ACTS.map(a => { if (!DATES[a.id]) return null; const d = document.createElement('div'); d.className = 'dt'; d.textContent = DATES[a.id]; d.style.left = (a.start / TOTAL * 100) + '%'; tl.appendChild(d); return d; });
// 核心事件：进度条上的菱形标记，标签分两行避让
const EVENTS = [['刘备反', 'liubei', 0], ['破刘备', 'liubei', 16], ['围白马', 'baima_siege', 8], ['斩颜良', 'baima_relief', 30], ['斩文丑', 'yanjin', 46], ['关羽归刘', 'regroup', 10], ['连营对峙', 'standoff', 0], ['霹雳车', 'standoff', 30], ['地道长堑', 'standoff', 46], ['烧粮车', 'supply', 0], ['许攸来投', 'wuchao', 0], ['火烧乌巢', 'wuchao', 60], ['张郃降', 'collapse', 12], ['袁军溃', 'collapse', 20]].map(([n, act, bt]) => {
  const t = anchor(act, bt), f = t / TOTAL * 100;
  const m = document.createElement('div'); m.className = 'ev'; m.style.left = f + '%'; m.title = n; tl.appendChild(m);
  const l = document.createElement('div'); l.className = 'el'; l.textContent = n; l.style.left = f + '%'; tl.appendChild(l);
  return { n, t, m, l };
});
function layoutEvents() {
  const W = tl.clientWidth, rows = [[], []];
  for (const e of EVENTS) {
    const x = e.t / TOTAL * W, w = e.l.offsetWidth || e.n.length * 12, r0 = [x - w / 2 - 4, x + w / 2 + 4];
    let row = -1; for (let i = 0; i < 2; i++) if (!rows[i].some(r => r0[0] < r[1] && r0[1] > r[0])) { row = i; break; }
    if (row < 0) { e.l.style.display = 'none'; continue; }
    rows[row].push(r0); e.l.style.display = ''; e.l.style.top = (row ? 0 : 14) + 'px'; e.l.style.setProperty('--h', (row ? 16 : 2) + 'px');
  }
}
layoutEvents(); addEventListener('resize', layoutEvents);
tl.insertAdjacentHTML('beforeend', '<div class="fill"></div><div class="knob"></div>');
let lastBeat = null;
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function statusAt(t) { const ai = actAt(t), a = ACTS[ai], p = ACTS[Math.max(0, ai - 1)], u = ease(cl((t - a.start) / (a.dur * .6))); const o = {}; for (const s of ['cao', 'yuan']) { o[s] = {}; for (const k of ['troops', 'grain', 'morale']) o[s][k] = lerp(p.status[s][k], a.status[s][k], u); } return o; }
let lastAct = null;
function ui(t) {
  const b = BEATS.findLast(b => b.start <= t) || BEATS[0], a = b.act;
  if (b !== lastBeat) {
    lastBeat = b;
    $('#sub').textContent = b.text;
    $('#q .qt').textContent = b.quote ? '“' + b.quote + '”' : ''; $('#q').style.display = b.quote ? '' : 'none';
    $('#q .src').textContent = b.quote && b.src ? D.sources[b.src] : '';
  }
  if (a !== lastAct) {
    lastAct = a; const [h, n] = a.title.split(' · ');
    const nm = n || h; // 不再用“第几幕”，只写事件名
    $('#act .t').textContent = nm; $('#act .d').textContent = a.date;
    $('#title .t').textContent = nm; $('#title .d').textContent = a.date; $('#title .c').textContent = a.cause;
    SEGS.forEach((d, i) => d.classList.toggle('on', ACTS[i] === a)); DTS.forEach((d, i) => d && d.classList.toggle('on', ACTS[i] === a));
  }
  const ta = t - a.start; $('#title').style.opacity = ta < 4.5 ? Math.min(1, ta / .6) * Math.min(1, (4.5 - ta) / .8) : 0;
  $('#cap').style.opacity = ta < 3.6 && b === a.beats[0] && false ? 0 : 1;
  let cur = null; for (const e of EVENTS) { const p = t >= e.t; if (p !== e.p) { e.p = p; e.m.classList.toggle('past', p); e.l.classList.toggle('past', p); } if (p && t - e.t < 12) cur = e; } for (const e of EVENTS) { const c = e === cur; if (c !== e.c) { e.c = c; e.l.classList.toggle('cur', c); } }
  const f = t / TOTAL * 100; $('#tl .fill').style.width = f + '%'; $('#tl .knob').style.left = f + '%'; $('#time').textContent = `${fmt(t)} / ${fmt(TOTAL)}`;
}

// ---------- 播放 ----------
let now = +(Q.get('t') || 0), playing = !Q.get('shot'), speed = 1, last = performance.now();
const pp = $('#pp'); pp.onclick = () => { if (now >= TOTAL) now = 0; playing = !playing; pp.textContent = playing ? '暂停' : '播放'; };
$('#sp').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? .5 : 1; $('#sp').textContent = speed + '×'; };
let drag = false; const seek = e => { const r = tl.getBoundingClientRect(); now = cl((e.clientX - r.left) / r.width) * TOTAL; };
tl.onpointerdown = e => { drag = true; tl.setPointerCapture(e.pointerId); seek(e); }; tl.onpointermove = e => drag && seek(e); tl.onpointerup = () => drag = false;
addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); pp.click(); } if (e.code === 'ArrowRight') now = Math.min(TOTAL, now + 5); if (e.code === 'ArrowLeft') now = Math.max(0, now - 5); });

function frame(t) {
  FXT.value = t; windU.value = t;
  if (!free) { camAt(t); ctl.target.copy(tgt); }
  else {
    if (focus) {
      const p = focus.get(t);
      if (!p) focus = null;
      else {
        const goal = new V3(p[0], hAt(p[0], p[1]), p[1]), u = ease(cl((performance.now() - focus.s) / 1500));
        if (!focus.done) { ctl.target.lerpVectors(focus.t0, goal, u); cam.position.copy(ctl.target).addScaledVector(focus.dir, Math.exp(lerp(Math.log(focus.d0), Math.log(focus.d), u))); if (u >= 1) { focus.done = true; if (!focus.follow) focus = null; } }
        else { goal.sub(ctl.target); ctl.target.add(goal); cam.position.add(goal); }
      }
    }
    ctl.update(); tgt.copy(ctl.target);
  }
  const dist = cam.position.distanceTo(tgt);
  lightAt(t, tgt, dist); updLights(t);
  for (const a of ARMIES) a.update(t);
  VG.update(t, cam);
  for (const f of S.MOVERS) f(t);
  for (const v of S.VOLLEYS) v.update(t);
  // 宏观元素随镜头距离淡入淡出
  const macro = sstep(6000, 16000, dist);
  const TS = {};
  for (const id in TOK) TS[id] = tokenState(id, t);
  for (const id in TOK) {
    const g = TOK[id], s = TS[id];
    g.visible = s.vis && s.alpha > .01 && !!s.pos && !VG.hides(t, s.pos[0], s.pos[1]); if (!g.visible) { g.userData.ring.visible = false; continue; }
    const y = hAt(s.pos[0], s.pos[1]); g.position.set(s.pos[0], y, s.pos[1]);
    const dc = cam.position.distanceTo(g.position), sc = (.25 + .75 * s.alpha) * dc * (id.endsWith('_main') ? .03 : .024) * (1 - .4 * sstep(1e5, 6e5, dc)); g.scale.setScalar(sc);
    g.userData.sc = sc; g.userData.op = s.alpha;
    // 和敌军相遇（相距不到两个身位）就交手，面对面
    let foe = null, fd = 1e9; for (const k in TOK) { const o = TS[k]; if (k === id || !o.vis || !o.pos || o.alpha < .3 || o.side === s.side || (s.side === 'liu' && o.side === 'yuan') || (s.side === 'yuan' && o.side === 'liu')) continue; const d = Math.hypot(o.pos[0] - s.pos[0], o.pos[1] - s.pos[1]); if (d < fd) { fd = d; foe = o; } }
    const fight = foe && fd < sc * 7, rout = s.alpha < .8 && !s.moving;
    const mode = fight ? 'fight' : s.moving ? 'walk' : rout ? 'rout' : 'idle';
    QB.poseUnit(g.userData.U, mode, t);
    const cy = Math.atan2(cam.position.x - g.position.x, cam.position.z - g.position.z), cp = Math.asin(cl((cam.position.y - g.position.y) / Math.max(1, cam.position.distanceTo(g.position)), -1, 1));
    g.rotation.y = cy; g.rotation.x = -Math.max(0, cp - .3) * .85;
    let face = cy;
    if (fight) face = Math.atan2(foe.pos[0] - s.pos[0], foe.pos[1] - s.pos[1]);
    else if (s.moving) face = Math.atan2(s.moving.to[0] - s.moving.from[0], s.moving.to[1] - s.moving.from[1]);
    // 侧身朝镜头：朝向和镜头方向的夹角压到 ±70°，像戏台亮相
    let rel = Math.atan2(Math.sin(face - cy), Math.cos(face - cy)); rel = Math.sign(rel) * Math.min(Math.abs(rel), 1.2); g.userData.U.g.rotation.y = rel;
    { const rg = g.userData.ring, pu = .5 + .5 * Math.sin(t * 2.4 + id.length); rg.visible = true; rg.position.copy(g.position); rg.position.y += .15 * sc; rg.scale.setScalar(sc * rg.userData.r * (1 + .08 * pu)); rg.material.color.set(SIDEC[s.side]); rg.material.opacity = s.alpha * (.3 + .2 * pu); }
  }
  const amac = sstep(15000, 40000, dist);
  for (const A of arrows) { const e = A.e; A.m.visible = t >= e.t0 && t < e.actEnd && amac > .02; A.m.material.uniforms.prog.value = cl((t - e.t0) / (e.t1 - e.t0)); A.m.material.uniforms.op.value = cl((e.actEnd - t) / 2) * amac; }
  overlays(t, dist);
  ui(t);
  post.mat.uniforms.t.value = t; post.mat.uniforms.cdist.value = cam.position.distanceTo(tgt);
  if (Q.get('nopost')) ren.render(scene, cam); else post.render(scene, cam);
}

// ---------- 每帧：部队色块、阵线、文字避让 ----------
const UIBOX = ['#act', '#title', '#cap', '#bot'].map(q => document.querySelector(q));
let chSorted = false;
function overlays(t, dist) {
  const yawC = Math.atan2(cam.position.x - tgt.x, cam.position.z - tgt.z);
  for (const F of FP) {
    const a = F.a; if (!a.mesh.visible) { F.g.visible = false; continue; }
    const [x, z, yaw] = a.center(t); F.g.position.set(x, (a.yAbs ?? hAt(x, z)) + (a.yOff || 0) + 1.5, z); F.g.rotation.y = yaw;
    const dc = cam.position.distanceTo(F.g.position), sg = a.seg(t), spr = lerp(sg.a.spread ?? 1, sg.b.spread ?? 1, sg.u);
    const k = Math.max(1, dc * .012 / Math.max(F.w, F.d)); F.m.scale.set(F.w * spr * k, F.d * k, 1);
    const op = sstep(300, 1000, dc) * (1 - sstep(40000, 90000, dc)) * (a.routT() <= t ? .45 : 1);
    F.g.visible = op > .02; F.m.material.opacity = op * .85;
  }
  for (const f of FRONTS) { const on = t >= f.t0 && t < f.t1, op = on ? sstep(1200, 3000, dist) * (1 - sstep(60000, 120000, dist)) * cl((t - f.t0) / 1.5) : 0; f.m.visible = op > .02; f.u.op.value = op * .8; f.u.w.value = cl(dist * .006, 40, 500); f.op = op; }
  roadU.w.value = cl(dist * .0016, 4, 700); roadU.op.value = sstep(2500, 8000, dist); roadU.lit.value = sun.intensity > .8 ? 1 : .45;
  // 避让：先放界面框，再按优先级放部队色牌，最后放地名
  const placed = [], v = new V3(), CP = [];
  for (const el of UIBOX) { if (!el || el.hidden || getComputedStyle(el).opacity < .05) continue; const r = el.getBoundingClientRect(); if (r.width) placed.push([r.left, r.top, r.right, r.bottom]); }
  const hit = r => placed.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
  // 部队人物在屏幕上占的框也算进去，标签不压任何一支部队
  for (const id in TOK) { const g = TOK[id]; if (!g.visible) continue; const a = scr(g.position); v.copy(g.position); v.y += 4 * g.userData.sc; const b = scr(v); if (!a || !b) continue; const h = Math.abs(a[1] - b[1]), w = h * .9; placed.push([a[0] - w, b[1], a[0] + w, a[1]]); }
  if (!chSorted) { CH.sort((a, b) => b.pri - a.pri); GL.sort((a, b) => b.pri - a.pri); chSorted = true; }
  for (const c of CH) {
    let op = 0;
    if (c.army) { const a = c.army; if (a.mesh.visible && t < (c.until ?? Infinity) + 3) { const [x, z] = a.center(Math.min(t, c.until ?? Infinity)); v.set(x, hAt(x, z) + 8, z); op = 1 - sstep(2500, 5000, cam.position.distanceTo(v)); } }
    else if (c.tok) { const g = TOK[c.tok]; if (g.visible) { const hx = cam.position.x - g.position.x, hz = cam.position.z - g.position.z, hl = Math.hypot(hx, hz) || 1, rr = 2.9 * g.userData.sc; v.set(g.position.x + hx / hl * rr, g.position.y, g.position.z + hz / hl * rr); op = g.userData.op; c.below = true; // 标签放在部队脚下圈的前沿下面，不挡人物
      const st = tokenState(c.tok, t); let at = ''; if (!st.moving) { let bd = 4000; for (const k in PXZ) { const d = Math.hypot(PXZ[k][0] - g.position.x, PXZ[k][1] - g.position.z); if (d < bd) { bd = d; at = P[k].name; } } } // 驻在城邑时，色牌上写“驻某地”
      if (at !== c.at) { c.at = at; const def = D.tokens[c.tok]; c.el.innerHTML = def.name + (at ? '<b>驻' + at + '</b>' : '') + (def.note ? '<i>' + def.note + '</i>' : ''); const dd = c.el.style.display; c.el.style.display = 'block'; c.w = c.el.offsetWidth; c.h = c.el.offsetHeight; c.el.style.display = dd; } } }
    else if (c.mark) { const k = c.mark; if (t >= k.t0 && t < k.t1) { v.set(k.x, k.y, k.z); op = cl((t - k.t0) / .8) * (1 - sstep(4000, 8000, dist)); } }
    else if (c.edge) { const E = c.edge; if (t >= E.t0) { v.set(E.x, hAt(E.x, E.z) + 50, E.z); op = cl((t - E.t0) / 1.5) * sstep(25000, 50000, dist); } }
    else if (c.grain) { const G = c.grain; if (G.m.visible) { v.copy(G.m.position); v.y += 14 * G.s; op = cl((t - G.t0) / 2) * sstep(4000, 9000, dist); } }
    else { const f = FRONTS.find(f => f.c === c); if (f && f.op > .05) { v.set(f.mid[0], hAt(f.mid[0], f.mid[1]) + 20, f.mid[1]); op = f.op; } }
    let show = op > .05; let r;
    if (show) { const s = scr(v); if (!s) show = false; else { r = c.below ? [s[0] - c.w / 2, s[1] + 2, s[0] + c.w / 2, s[1] + c.h + 2] : [s[0] - c.w / 2, s[1] - c.h - 4, s[0] + c.w / 2, s[1] - 4]; if (c.below && hit(r)) { let ok = false; for (const [dx, dy] of [[-c.w * .5 - 34, -c.h * .6], [c.w * .5 + 34, -c.h * .6], [-c.w * .5 - 34, -c.h * 2], [c.w * .5 + 34, -c.h * 2], [-c.w * .5 - 34, c.h * .4], [c.w * .5 + 34, c.h * .4], [0, c.h * 1.2]]) { const r2 = [r[0] + dx, r[1] + dy, r[2] + dx, r[3] + dy]; if (!hit(r2)) { r = r2; ok = true; break; } } if (!ok) { r = [r[0] - c.w * .5 - 34, r[1] - c.h * .6, r[2] - c.w * .5 - 34, r[3] - c.h * .6]; for (let k = 0; k < 6 && CP.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]); k++) { r[1] += c.h + 4; r[3] += c.h + 4; } c.force = true; } else c.force = false; } else c.force = false; if (r[2] < 0 || r[0] > innerWidth || r[3] < 0 || r[1] > VH() || (!c.force && hit(r))) show = false; } }
    if (show) { placed.push([r[0] - 3, r[1] - 3, r[2] + 3, r[3] + 3]); CP.push(placed[placed.length - 1]); c.el.style.transform = `translate(${r[0].toFixed(1)}px,${r[1].toFixed(1)}px)`; c.el.style.opacity = op.toFixed(2); }
    if (show !== c.on) { c.el.style.display = show ? 'block' : 'none'; c.on = show; }
  }
  for (const G of GR) { const on = t >= G.t0 && t < G.t1, dc = cam.position.distanceTo(G.m.position); G.s = Math.max(1, dc * .0016); G.m.scale.setScalar(G.s); G.m.position.set(G.x + 5 * G.s * 2.2, hAt(G.x, G.z), G.z - 5 * G.s * 1.2); G.m.visible = on && dc * .0016 > 1.2; }
  for (const I of ICONS) { const dc = cam.position.distanceTo(I.g.position), sc = dc * I.k; I.g.visible = sc > I.half * 1.25; I.s = Math.max(sc, I.half); I.g.scale.setScalar(I.s); if (I.s > I.half * 1.01) { const p = I.g.position, cy = Math.atan2(cam.position.x - p.x, cam.position.z - p.z), cp = Math.asin(cl((cam.position.y - p.y) / Math.max(1, dc), -1, 1)); I.g.rotation.set(-Math.max(0, cp - .35) * .8, cy, 0, 'YXZ'); } else I.g.rotation.set(0, 0, 0); } // Q 版城池远看时转向镜头、后仰，能看到城门
  const cs = Math.cos(yawC), sn = Math.sin(yawC);
  for (const L of GL) {
    L.rect = null;
    const op = sstep(L.minD * .7, L.minD, dist) * (1 - sstep(L.maxD, L.maxD * 1.3, dist));
    if (op < .03) { L.g.visible = false; continue; }
    const dL = cam.position.distanceTo(L.g.position), hW = dL * L.k, wW = hW * L.aspect, ox = L.off * hW; let oz = L.icon && L.icon.g.visible ? L.icon.s * 1.15 + hW * .5 : 0;
    for (const id in TOK) { const g = TOK[id]; if (!g.visible || g.userData.op < .3) continue; const R = g.userData.ring.userData.r * g.userData.sc, dx = g.position.x - L.x, dz = g.position.z - L.z; // 部队驻在地名上时，字挪到部队下方
      if (Math.abs(dx) < R * 1.2 + wW / 2 && Math.abs(dz) < R * 1.4 + hW) oz = Math.max(oz, dz + R * .62 + hW * .5); }
    L.g.rotation.y = yawC; L.m.scale.set(wW, hW, 1); L.m.position.x = ox; L.m.position.z = oz;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, ok = true, hy = hAt(L.x, L.z);
    for (const [lx, lz] of [[ox - wW / 2, oz - hW / 2], [ox + wW / 2, oz - hW / 2], [ox - wW / 2, oz + hW / 2], [ox + wW / 2, oz + hW / 2], [ox, oz]]) hy = Math.max(hy, hAt(L.x + lx * cs + lz * sn, L.z - lx * sn + lz * cs));
    L.g.position.y = hy + 20 + hW * .03; // 贴地字浮在地形之上；部队、城池模型挡在字前面（字不压部队和城）
    for (const [lx, lz] of [[ox - wW / 2, oz - hW / 2], [ox + wW / 2, oz - hW / 2], [ox - wW / 2, oz + hW / 2], [ox + wW / 2, oz + hW / 2]]) {
      v.set(L.g.position.x + lx * cs + lz * sn, L.g.position.y, L.g.position.z - lx * sn + lz * cs); const s = scr(v); if (!s) { ok = false; break; }
      x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[0]); y0 = Math.min(y0, s[1]); y1 = Math.max(y1, s[1]);
    }
    const r = [x0, y0, x1, y1];
    if (!ok || x1 < 0 || x0 > innerWidth || y1 < 0 || y0 > VH() || hit(r)) { L.g.visible = false; continue; }
    placed.push([x0 - 4, y0 - 2, x1 + 4, y1 + 2]); L.rect = r; L.g.visible = true; L.m.material.opacity = op;
  }
}
function loop(ts) {
  const dt = Math.min(.1, (ts - last) / 1000); last = ts;
  if (playing && !drag) now = Math.min(TOTAL, now + dt * speed);
  if (now >= TOTAL && playing) { playing = false; pp.textContent = '重播'; }
  frame(now); requestAnimationFrame(loop);
}
window.__rects = () => ({ ground: GL.filter(L => L.rect).map(L => ({ n: L.name, r: L.rect })), chips: CH.filter(c => c.on).map(c => ({ n: c.el.textContent, r: [...(c.el.style.transform.match(/[-\d.]+/g) || []).map(Number)] })) });
window.__seek = t => { now = t; frame(t); };
window.__focus = () => ({ free, focus: focus && { s: focus.s, now: performance.now(), d: focus.d, d0: focus.d0, t0: focus.t0.toArray(), g: focus.get(now) } });
window.__list = () => { const r = []; scene.traverse(o => { if ((o.isMesh || o.isPoints) && o.geometry) { o.geometry.computeBoundingSphere(); const bs = o.geometry.boundingSphere; if (bs && bs.radius > 5000 || o.isPoints) r.push([o.type, o.material.type, Math.round(bs.radius), o.geometry.attributes.position.count, o.visible]); } }); return r; };
window.__hide = n => { scene.traverse(o => { if (o.isPoints) o.visible = !n; }); };
window.__army = (k, n, t) => SITES[k].armies[n].center(t);
window.__inst = (k, n) => { const a = SITES[k].armies[n], M4 = new THREE.Matrix4(), p = new THREE.Vector3(); const r = []; for (const i of [0, 100, 300]) { a.mesh.getMatrixAt(i, M4); p.setFromMatrixPosition(M4); r.push([p.x, p.y, p.z, hAt(p.x, p.z)]); } return [a.mesh.visible, a.mesh.count, r, a.mesh.geometry.attributes.position.count]; };
window.__shots = (a, b) => SHOTS.filter(s => s.t >= a && s.t <= b).map(s => [s.t.toFixed(1), s.site, s.dyn, s.x && Math.round(s.x), s.z && Math.round(s.z), s.d]);
window.__ray = () => { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(0, 0), cam); return rc.intersectObjects(scene.children, true).filter(h => h.object.visible && h.object.parent.visible).slice(0, 4).map(h => [h.object.material.type, h.object.material.color && h.object.material.color.getHexString(), h.object.isInstancedMesh && (() => { const M4 = new THREE.Matrix4(), p = new THREE.Vector3(), r = []; for (let i = 0; i < Math.min(4, h.object.count); i++) { h.object.getMatrixAt(i, M4); p.setFromMatrixPosition(M4); r.push(p.toArray().map(Math.round)); } return [h.object.count, r, h.instanceId]; })(), (h.object.geometry.computeBoundingBox(), [h.object.geometry.boundingBox.min, h.object.geometry.boundingBox.max].map(v => v.toArray().map(Math.round))),h.object.type, h.object.geometry.type, Math.round(h.distance), h.object.position.toArray().map(Math.round), h.object.scale.toArray().map(v => +v.toFixed(1)), h.object.renderOrder]); };
window.__dbg = () => ({ cam: cam.position.toArray().map(Math.round), tgt: tgt.toArray().map(Math.round), shadow: sun.castShadow, hemi: hemi.intensity, sun: sun.intensity, fog: scene.fog.density });
window.__info = { TOTAL, acts: ACTS.map(a => ({ id: a.id, start: a.start, dur: a.dur })), shots: SHOTS.map(s => s.t), anchors: { S: anchor('baima_siege', 24), R: anchor('baima_relief', 30) }, vg: VG.list.map(v => v.id + ' ' + v.t0.toFixed(1) + '-' + v.t1.toFixed(1)), beats: BEATS.map(b => b.act.id + ':' + b.t + '@' + b.start.toFixed(1)) };
document.getElementById('load').remove();
requestAnimationFrame(loop);
