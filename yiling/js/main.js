import * as THREE from 'three';
import { S, load, lerp, clamp, sst, actAt , focusAt, isMajor, placeSide, SIDE } from './data.js';
import { buildTerrain, T as TER, groundY } from './terrain.js';
import { C, initCamera, resize, applyCamera, project, pan, zoom, focus, camBeat, turn, recordCam } from './camera.js';
import { buildTroops, updateTroops, TR } from './troops.js';
import { buildStages, updateStages } from './stage.js';
import { buildOverlay, updateOverlay } from './overlay.js';
import { buildUI, updateHUD, layoutLabels, layoutMarks } from './ui.js';
import { updateAtmos, glowReset, addGlow, glowCommit } from './atmos.js';

const SHOT = new URLSearchParams(location.search).has('shot');
const A = { t: 0, playing: !SHOT, speed: 1, act: [], frame: 0 };
let renderer, scene, amb, sun;

function frame(dt, snap) {
  const t = A.t;
  const stage = updateStages(t);
  applyCamera(t, dt, snap);
  const K = updateAtmos(t, scene, stage); glowReset();
  setTheme(K.night);
  const far = sst(200, 560, C.cur.d);
  for (const c of TER.cities) {
    c.scr ||= { x: 0, y: 0, ppu: 1 };
    const p = c.p; c.g.visible = !(stage && Math.hypot(p.x - stage.vg.P.x, p.z - stage.vg.P.z) < 24); // 戏台周围的城池图标一并收起，免得顶在人物头上
    project(p.x, c.g.position.y, p.z, c.scr);
    const F = focusAt(t), key = isMajor(p) || F.places.has(p.id), px = (p.minor ? 9 : key ? 15 : 11) * (1 - .25 * far); // 全景时城池小，只有正在讲的和要地稍大
    if (far > .5 && p.minor && !F.places.has(p.id)) c.g.visible = false;
    const sd = placeSide(p, t); if (sd !== c.side) { c.side = sd; c.flag.material.color.set(sd ? SIDE[sd] : 0xb9b2a2); }
    const s = c.s = Math.max(c.nat, px / (2.3 * c.scr.ppu));
    if (c.g.visible && K.night > 0.03) addGlow(p.x, c.g.position.y, p.z, s * 2.6, p.minor ? 0.5 : 0.8); // 夜里城中有灯火
    c.g.scale.setScalar(s); c.g.rotation.set(-clamp((s / c.nat - 1) * 0.5, 0.12, 0.62) * (0.6 + 0.4 * far), C.cur.h || 0, 0, 'YXZ'); // 城门始终朝向镜头
  }
  A.act = updateTroops(t, snap, stage ? stage.vg.P : null);
  updateOverlay(t, stage, snap);
  if (stage && K.night > 0.03) addGlow(stage.vg.P.x, stage.g.position.y + 0.1, stage.vg.P.z + 1.5, 10 * stage.g.scale.x, 1.5);
  glowCommit(t);
  renderer.render(scene, C.camera);
  if (snap || (A.frame++ & 1) === 0) layoutLabels(A.act, stage, t, snap);
  updateHUD(t, A.playing, A.speed, C.manual);
  const fd = document.getElementById('fade'); if (fd) fd.style.opacity = C.fade || 0;
}
// 夜里界面换成深底浅字
function setTheme(night) {
  const n = night > 0.5; if (n !== A.night) { A.night = n; document.body.classList.toggle('night', n); }
  const h = '#' + scene.background.getHexString();
  if (h !== A.bg) { A.bg = h; document.documentElement.style.setProperty('--bg', h); }
}
function seek(t) { A.t = clamp(t, 0, S.TOTAL - 0.01); frame(0, true); }

async function boot() {
  await load();
  try { await document.fonts.load('20px WK', '夷陵之战舆图'); } catch (e) { }
  renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('gl'), antialias: true });
  renderer.setPixelRatio(SHOT ? 1 : Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
  scene = new THREE.Scene(); scene.background = new THREE.Color(0xf3ebd8);
  amb = new THREE.AmbientLight(0xffffff, 2.6); sun = new THREE.DirectionalLight(0xffffff, 0.6); scene.add(amb, sun);
  initCamera();
  await buildTerrain(scene, renderer, amb, sun);
  buildTroops(scene); buildStages(scene); buildOverlay(scene);
  const api = {
    seek, toggle: () => { A.playing = !A.playing; if (A.t >= S.TOTAL - 0.05 && A.playing) A.t = 0; }, speed: () => { A.speed = A.speed === 1 ? 2 : A.speed === 2 ? 4 : A.speed === 4 ? 0.5 : 1; },
    auto: () => { C.manual = false; C.follow = null; },
    focusPlace: p => focus(p.x, p.z + 2, 95),
    focusToken: o => { const T = TR.list.find(x => x.o === o); focus(T.x, T.z, 110, () => T.shown ? T : null); },
  };
  buildUI(api);
  input(api);
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); resize(); layoutMarks(); if (!A.playing) frame(0, true); });
  { const f = document.createElement('div'); f.id = 'fade'; f.style.cssText = 'position:fixed;inset:0;background:var(--bg,#f3ebd8);opacity:0;pointer-events:none;z-index:5'; document.body.appendChild(f); }
  frame(0, true);
  window.__seek = seek;
  window.__info = { beats: S.beats.map(b => ({ a: b.act.id, i: b.i, t0: b.t0, t1: b.t1, vg: b.vg ? b.vg.id : null, text: b.text })), TOTAL: S.TOTAL, acts: S.acts.map(a => ({ id: a.id, start: a.start })), vg: S.vgs.map(v => `${v.id}@${v.t0.toFixed(0)}-${v.t1.toFixed(0)}[${v.beats.map(b => b.t0.toFixed(0)).join(',')}]`) };
  document.body.classList.add('ready');
  let last = performance.now();
  const loop = now => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (A.playing) { A.t += dt * A.speed; if (A.t >= S.TOTAL) { A.t = S.TOTAL - 0.01; A.playing = false; } }
    if (!SHOT || A.playing) frame(dt, false);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

function input(api) {
  const cv = renderer.domElement, pts = new Map(); let moved = 0, pinch = 0;
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; pinch = 0; });
  cv.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
    if (pts.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 5) { if (e.buttons & 2) turn(dx * 0.005, -dy * 0.003); else pan(dx, dy); } }
    else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(pinch / d); pinch = d; moved = 99; }
  });
  const up = e => {
    if (pts.has(e.pointerId) && pts.size === 1 && moved <= 5) pick(e.clientX, e.clientY, api);
    pts.delete(e.pointerId); pinch = 0;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); });
  cv.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  addEventListener('keydown', e => {
    if (e.code === 'Space') { e.preventDefault(); api.toggle(); }
    else if (e.code === 'ArrowRight') seek(A.t + 5); else if (e.code === 'ArrowLeft') seek(A.t - 5);
    // 自由镜头：Q/E 左右转，R/F 抬高压低；K 把当前镜头记成这一拍的 cam（定镜）
    else if (e.code === 'KeyQ') turn(-0.08); else if (e.code === 'KeyE') turn(0.08);
    else if (e.code === 'KeyR') turn(0, 0.05); else if (e.code === 'KeyF') turn(0, -0.05);
    else if (e.code === 'KeyK') { const r = recordCam(camBeat(A.t)), txt = JSON.stringify(r); console.log('cam', txt); navigator.clipboard?.writeText(txt).catch(() => { }); toast('已记下镜头：' + r.act + ' 第 ' + (r.beat + 1) + ' 拍（已复制）'); }
    if (!A.playing) frame(0, false);
  });
  // 右键拖动：转镜头
  cv.addEventListener('contextmenu', e => e.preventDefault());
}
function toast(msg) {
  let el = document.getElementById('toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.style.cssText = 'position:fixed;left:50%;top:56px;transform:translateX(-50%);background:rgba(40,34,28,.82);color:#f3ebd8;padding:6px 14px;border-radius:6px;font-size:14px;z-index:40;pointer-events:none;transition:opacity .4s'; document.body.appendChild(el); }
  el.textContent = msg; el.style.opacity = 1; clearTimeout(el._t); el._t = setTimeout(() => el.style.opacity = 0, 2200);
}
function pick(x, y, api) {
  for (const T of A.act) if (T.box && x > T.box.x0 && x < T.box.x1 && y > T.box.y0 && y < T.box.y1) return api.focusToken(T.o);
  let best = null, bd = 30;
  for (const c of TER.cities) { const d = Math.hypot(c.scr.x - x, c.scr.y - y); if (c.g.visible && d < bd) { bd = d; best = c; } }
  if (best) api.focusPlace(best.p);
}
boot().catch(e => { console.error(e); document.getElementById('load').textContent = '载入失败：' + e.message; });
