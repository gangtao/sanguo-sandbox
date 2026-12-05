import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import * as W from './world.js';
import { proj, hAt } from './world.js';
import * as S from './sites.js';
import { ARMIES } from './army.js';
import { FXT, updLights } from './fx.js';
import { windU } from './models.js';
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
const cam = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 2, 3e6);
addEventListener('resize', () => { ren.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); });
await W.buildTerrain(scene); W.buildWater(scene, RV);
const { hemi, sun } = W.makeLights(scene);
scene.fog = new THREE.FogExp2('#8a8c88', 1e-5);
const post = W.makePost(ren);
const P = D.places;
if (!Q.get('notown')) S.towns(scene, P);
const SITES = { baima: S.baima(scene, P, anchor) };
const NAMETAGS = [];

// ---------- 文字牌 ----------
function textTex(txt, { size = 64, color = '#f2e6cc', bg = null, pad = 14, border = null } = {}) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); x.font = `${size}px WK`;
  const w = Math.ceil(x.measureText(txt).width) + pad * 2, h = size + pad * 2; c.width = w; c.height = h; x.font = `${size}px WK`;
  if (bg) { x.fillStyle = bg; x.beginPath(); x.roundRect(2, 2, w - 4, h - 4, 8); x.fill(); if (border) { x.strokeStyle = border; x.lineWidth = 3; x.stroke(); } }
  x.fillStyle = color; x.textBaseline = 'middle'; x.fillText(txt, pad, h / 2 + 2);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return { t, aspect: w / h };
}
function label(txt, h, opts) {
  const { t, aspect } = textTex(txt, opts);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, transparent: true, fog: false, sizeAttenuation: false }));
  const k = h * .0105; s.scale.set(k * aspect, k, 1); s.renderOrder = 10; s.userData.base = [k * aspect, k]; return s;
}
const B = W.bounds();
function placeXZ(id) { const p = P[id]; let [x, z] = proj(p.lon, p.lat); x = cl(x, B.x0 + 5000, B.x1 - 5000); z = cl(z, B.z0 + 5000, B.z1 - 5000); return [x, z]; }
const LABELS = [];
for (const id in P) {
  if (id.startsWith('_')) continue;
  const p = P[id], [x, z] = placeXZ(id), big = ['xu', 'ye'].includes(id);
  const name = p.offmap ? (p.offmap === 'east' ? p.name + ' →' : p.name + ' ↓') : p.name;
  const l = label(name, big ? 4.2 : 3.4, { bg: 'rgba(40,28,18,.82)', border: 'rgba(200,170,120,.5)', size: 56 });
  l.position.set(x, hAt(x, z) + 60, z); scene.add(l); LABELS.push({ l, minor: !!p.minor || ['yuanwu', 'gushi', 'ji', 'huojia', 'aocang'].includes(id), x, z });
}
for (const k in SITES) for (const [key, name, side, until] of (SITES[k].tags || [])) { const l = label(name, 2.8, { bg: side === 'cao' ? 'rgba(110,30,22,.85)' : 'rgba(120,92,36,.85)', size: 48 }); scene.add(l); NAMETAGS.push({ l, army: SITES[k].armies[key], until }); }
const RLAB = [];
for (const [k, lo, la] of [['河（汉代故道）', 113.62, 35.05], ['济水', 114.65, 35.14], ['官渡水', 114.5, 34.71], ['太行山', 113.55, 35.95], ['嵩山', 113.05, 34.45], ['圃田泽', 113.82, 34.77], ['颍水', 113.4, 34.27]]) {
  const l = label(k, k.length > 3 ? 3 : 3.2, { color: k.endsWith('山') ? '#e8dcc0' : '#cfe0e4', size: 52 }); const [x, z] = proj(lo, la); l.position.set(x, hAt(x, z) + 300, z); scene.add(l); RLAB.push(l);
}

// ---------- 兵牌（宏观层） ----------
const SIDE = { cao: '#b8362a', yuan: '#c9a040', liu: '#3f7a72' };
const woodM = new THREE.MeshStandardMaterial({ color: '#6a4a2e', roughness: .7 });
const flagMs = {}; for (const s in SIDE) flagMs[s] = new THREE.MeshStandardMaterial({ color: SIDE[s], roughness: .8, side: THREE.DoubleSide, transparent: true });
function makeToken(id, def) {
  const g = new THREE.Group(), sz = def.size, w = 1.6 + sz * .55;
  const mats = [];
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, w * .7), woodM.clone()); base.position.y = .55; g.add(base); mats.push(base.material);
  const top = new THREE.Mesh(new THREE.BoxGeometry(w * .96, .14, w * .66), flagMs[def.side].clone()); top.position.y = 1.15; g.add(top); mats.push(top.material);
  const flags = [];
  const n = Math.min(3, Math.max(1, Math.round(sz / 2)));
  for (let i = 0; i < n; i++) {
    const fx = (i - (n - 1) / 2) * w * .32;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 5.2), base.material); pole.position.set(fx, 3.6, -w * .18); g.add(pole);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(.7, 2.4, 1, 6), top.material); fl.position.set(fx + .38, 4.7, -w * .18); g.add(fl); flags.push(fl);
  }
  if (id === 'cao_main' || id === 'yuan_main') { const p = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 4), base.material); p.position.set(w * .35, 3, w * .2); g.add(p); const cap = new THREE.Mesh(new THREE.ConeGeometry(1.2, .5, 12, 1, true), new THREE.MeshStandardMaterial({ color: id === 'cao_main' ? '#5a1a14' : '#6a5420', side: THREE.DoubleSide, transparent: true })); cap.position.set(w * .35, 5, w * .2); g.add(cap); mats.push(cap.material); }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const l = label(def.name, 2.6, { bg: 'rgba(20,14,10,.8)', size: 48 }); l.position.y = 8.2; g.add(l);
  g.userData = { flags, top, label: l, mats }; g.visible = false; scene.add(g); return g;
}
const TOK = {}; for (const id in D.tokens) TOK[id] = makeToken(id, D.tokens[id]);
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

// ---------- 镜头 ----------
// 宏观镜头（米）；战场镜头由各战场提供
const MAPSHOT = {
  all: { ll: [114.2, 35.05], d: 420000, pitch: 1.05, yaw: 0 },
  wide: { ll: [114.15, 35.05], d: 200000, pitch: .9, yaw: -.12 },
  wide_east: { ll: [114.7, 34.95], d: 240000, pitch: .95, yaw: -.15 },
  river: { ll: [114.4, 35.38], d: 95000, pitch: .7, yaw: -.25 },
};
const SHOTS = [];
let first = true;
for (const b of BEATS) {
  let m = first ? 'all' : b.map; first = false; if (!m) continue;
  if (m.startsWith('field:')) { const id = m.slice(6); if (SITES[id]) continue; const [x, z] = placeXZ(id); SHOTS.push({ t: b.start, x, z, d: 9000, pitch: .55, yaw: -.4 }); continue; }
  const s = MAPSHOT[m]; const [x, z] = proj(...s.ll); SHOTS.push({ t: b.start, x, z, d: s.d, pitch: s.pitch, yaw: s.yaw });
}
const lastMap = t => { let m = 'all'; for (const b of BEATS) { if (b.start > t + 1e-6) break; if (b.map) m = b.map; } return m; };
for (const k in SITES) for (const s of SITES[k].shots) if (lastMap(s.t) === 'field:' + k) SHOTS.push({ ...s, site: k });
SHOTS.sort((a, b) => a.t - b.t);
function shotPos(s, t) { if (s.dyn) { const [x, z] = SITES[s.site].armies[s.dyn].center(t); return [x, z]; } return [s.x, s.z]; }
const tgt = new V3();
function camAt(t) {
  let i = 0; while (i + 1 < SHOTS.length && SHOTS[i + 1].t <= t) i++;
  const cur = SHOTS[i], prev = i ? SHOTS[i - 1] : cur;
  const [x1, z1] = shotPos(cur, t), [x0, z0] = shotPos(prev, Math.min(t, cur.t));
  const dist = Math.hypot(x1 - x0, z1 - z0), big = Math.max(cur.d, prev.d);
  const dur = cur.cut ? .01 : cl(1.6 + Math.log10(Math.max(1, Math.max(cur.d, prev.d) / Math.min(cur.d, prev.d))) * .9 + (dist > big ? 1 : 0), 1.6, 4.5);
  const u = ease(cl((t - cur.t) / dur));
  let d = Math.exp(lerp(Math.log(prev.d), Math.log(cur.d), u));
  if (dist > big * .8 && big > 5000) d *= 1 + Math.sin(u * Math.PI) * (dist / big) * .9; // 远距离转场先拉高再落下
  const x = lerp(x0, x1, u), z = lerp(z0, z1, u), pitch = lerp(prev.pitch, cur.pitch, u);
  let yaw = lerp(prev.yaw, cur.yaw, u) + Math.sin(t * .04) * .05 * (d > 20000 ? 1 : .4);
  tgt.set(x, hAt(x, z), z);
  cam.position.set(x + Math.sin(yaw) * Math.cos(pitch) * d, tgt.y + Math.sin(pitch) * d, z + Math.cos(yaw) * Math.cos(pitch) * d);
  const gy = hAt(cam.position.x, cam.position.z) + 3; if (cam.position.y < gy) cam.position.y = gy;
  cam.lookAt(tgt);
}
// 自由镜头：拖动、滚轮或双指缩放后改为手动，点“回到自动镜头”恢复
const ctl = new OrbitControls(cam, ren.domElement); ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * .49; ctl.minDistance = 8; ctl.maxDistance = 9e5; ctl.zoomSpeed = 1.4; ctl.enabled = true;
let free = false;
ctl.addEventListener('start', () => { if (!free) { free = true; ctl.target.copy(tgt); document.getElementById('fc').hidden = false; } });
document.getElementById('fc').onclick = () => { free = false; document.getElementById('fc').hidden = true; };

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
for (const a of ACTS) { const d = document.createElement('div'); d.className = 'seg'; d.style.left = (a.start / TOTAL * 100) + '%'; d.style.width = (a.dur / TOTAL * 100) + '%'; const sp = document.createElement('span'); sp.textContent = a.title.split(' · ')[0]; d.appendChild(sp); d.title = a.title; tl.appendChild(d); }
tl.insertAdjacentHTML('beforeend', '<div class="fill"></div><div class="knob"></div>');
let lastBeat = null;
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
function statusAt(t) { const ai = actAt(t), a = ACTS[ai], p = ACTS[Math.max(0, ai - 1)], u = ease(cl((t - a.start) / (a.dur * .6))); const o = {}; for (const s of ['cao', 'yuan']) { o[s] = {}; for (const k of ['troops', 'grain', 'morale']) o[s][k] = lerp(p.status[s][k], a.status[s][k], u); } return o; }
const stat = $('#stat');
stat.innerHTML = `<div class="row h"><span></span><span>兵力</span><span>粮草</span><span>士气</span></div>` + ['cao', 'yuan'].map(s => `<div class="row"><span>${s === 'cao' ? '曹' : '袁'}</span>${['troops', 'grain', 'morale'].map(k => `<div class="bar"><i id="b_${s}_${k}" style="background:${SIDE[s]}"></i></div>`).join('')}</div>`).join('') + `<div class="h" style="margin-top:4px">兵力据史书换算为相对值；粮草、士气为推想</div>`;
function ui(t) {
  const b = BEATS.findLast(b => b.start <= t) || BEATS[0];
  if (b !== lastBeat) {
    lastBeat = b; const a = b.act;
    $('#act .t').textContent = a.title; $('#act .d').textContent = a.date; $('#act .c').textContent = a.cause; $('#sub').textContent = b.text;
    if (b.quote) { $('#card').style.opacity = 1; $('#card .q').textContent = '“' + b.quote + '”'; $('#card .src').textContent = b.src ? D.sources[b.src] : ''; }
    else { $('#card').style.opacity = b.level ? 1 : 0; $('#card .q').textContent = '（史书无此细节）'; $('#card .src').textContent = ''; }
    const lv = $('#card .lv'); lv.textContent = b.level; lv.className = 'lv ' + b.level;
  }
  const st = statusAt(t); for (const s of ['cao', 'yuan']) for (const k of ['troops', 'grain', 'morale']) document.getElementById(`b_${s}_${k}`).style.width = (st[s][k] * 100).toFixed(0) + '%';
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
  if (!free) camAt(t); else { ctl.update(); tgt.copy(ctl.target); }
  const dist = cam.position.distanceTo(tgt);
  lightAt(t, tgt, dist); updLights(t);
  for (const a of ARMIES) a.update(t);
  for (const f of S.MOVERS) f(t);
  for (const v of S.VOLLEYS) v.update(t);
  // 宏观元素随镜头距离淡入淡出
  const macro = sstep(6000, 16000, dist);
  for (const L of LABELS) { L.l.visible = macro > .02 && (!L.minor || dist < 160000); L.l.material.opacity = macro; }
  for (const l of RLAB) { l.visible = macro > .02; l.material.opacity = macro; }
  for (const id in TOK) {
    const g = TOK[id], s = tokenState(id, t);
    g.visible = s.vis && s.alpha > .01 && !!s.pos && macro > .02; if (!g.visible) continue;
    const y = hAt(s.pos[0], s.pos[1]); g.position.set(s.pos[0], y, s.pos[1]);
    const sc = (.35 + .65 * s.alpha) * cam.position.distanceTo(g.position) * .004; g.scale.setScalar(sc);
    for (const m of g.userData.mats) m.opacity = macro * s.alpha;
    g.userData.top.material.color.set(SIDE[s.side]);
    const L = g.userData.label; L.material.opacity = macro * s.alpha; L.scale.set(L.userData.base[0] / sc, L.userData.base[1] / sc, 1);
    for (const fl of g.userData.flags) fl.rotation.y = Math.sin(t * 2 + id.length) * .25;
    if (s.moving) g.rotation.y = Math.atan2(s.moving.to[0] - s.moving.from[0], s.moving.to[1] - s.moving.from[1]) + Math.PI;
  }
  const amac = sstep(15000, 40000, dist);
  for (const A of arrows) { const e = A.e; A.m.visible = t >= e.t0 && t < e.actEnd && amac > .02; A.m.material.uniforms.prog.value = cl((t - e.t0) / (e.t1 - e.t0)); A.m.material.uniforms.op.value = cl((e.actEnd - t) / 2) * amac; }
  for (const N of NAMETAGS) { const a = N.army; if (!a.mesh.visible) { N.l.visible = false; continue; } const [x, z] = a.center(Math.min(t, N.until ?? Infinity)); N.l.position.set(x, hAt(x, z) + 7, z); const dd = cam.position.distanceTo(N.l.position); N.l.visible = dd < 700 && t < (N.until ?? Infinity) + 3; }
  ui(t);
  post.mat.uniforms.t.value = t;
  if (Q.get('nopost')) ren.render(scene, cam); else post.render(scene, cam);
}
function loop(ts) {
  const dt = Math.min(.1, (ts - last) / 1000); last = ts;
  if (playing && !drag) now = Math.min(TOTAL, now + dt * speed);
  if (now >= TOTAL && playing) { playing = false; pp.textContent = '重播'; }
  frame(now); requestAnimationFrame(loop);
}
window.__seek = t => { now = t; frame(t); };
window.__list = () => { const r = []; scene.traverse(o => { if ((o.isMesh || o.isPoints) && o.geometry) { o.geometry.computeBoundingSphere(); const bs = o.geometry.boundingSphere; if (bs && bs.radius > 5000 || o.isPoints) r.push([o.type, o.material.type, Math.round(bs.radius), o.geometry.attributes.position.count, o.visible]); } }); return r; };
window.__hide = n => { scene.traverse(o => { if (o.isPoints) o.visible = !n; }); };
window.__dbg = () => ({ cam: cam.position.toArray().map(Math.round), tgt: tgt.toArray().map(Math.round), shadow: sun.castShadow, hemi: hemi.intensity, sun: sun.intensity, fog: scene.fog.density });
window.__info = { TOTAL, acts: ACTS.map(a => ({ id: a.id, start: a.start, dur: a.dur })), shots: SHOTS.map(s => s.t), anchors: { S: anchor('baima_siege', 24), R: anchor('baima_relief', 30) } };
document.getElementById('load').remove();
requestAnimationFrame(loop);
