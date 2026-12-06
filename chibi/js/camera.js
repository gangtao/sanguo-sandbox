// 镜头：自动编排（时间的纯函数）+ 手动
import * as THREE from 'three';
import { S, X, Z, lerp, clamp, sst, tokenAt, actAt, MAPW, MAPH, MARGIN } from './data.js';
export const C = { camera: null, cur: { x: 0, z: 0, d: 600, p: 1 }, manual: false, follow: null, off: 150, W: 1, H: 1, dW: 600, vd: new THREE.Vector3() };
const FOV = 30, TAN = Math.tan(FOV / 2 * Math.PI / 180);
export const pitchOf = d => lerp(0.70, 1.0, sst(70, 480, d));

export function initCamera() { C.camera = new THREE.PerspectiveCamera(FOV, 1, 2, 6000); resize(); return C.camera; }
export function resize() {
  const W = C.W = innerWidth, H = C.H = innerHeight;
  C.off = Math.round(clamp(H * 0.235, 130, 180));
  const fullH = H + C.off, asp = W / fullH;
  C.camera.aspect = asp; C.camera.setViewOffset(W, fullH, 0, C.off, W, H);
  C.camera.updateProjectionMatrix();
  // 全图取景：数值拟合，使舆图边框落在标题与字幕区之间
  let d = 600, z = 0; const top = 46, bot = H - C.off + 4, o = { x: 0, y: 0 };
  for (let i = 0; i < 14; i++) {
    const p = pitchOf(d); C.camera.position.set(0, 0.5 + d * Math.sin(p), z + d * Math.cos(p)); C.camera.lookAt(0, 0.5, z); C.camera.updateMatrixWorld(); C.camera.getWorldDirection(C.vd);
    const y0 = project(0, 0, -MAPH / 2 - 12, o).y, x0 = project(-MAPW / 2 - 14, 0, -MAPH / 2 - 12, o).x, y1 = project(0, 0, MAPH / 2 + 12, o).y, x1 = project(MAPW / 2 + 14, 0, MAPH / 2 + 12, o).x;
    const k = Math.max((y1 - y0) / (bot - top), (x1 - (W - x1)) / (W - 16));
    d *= lerp(1, k, 0.8); z += ((y0 + y1) / 2 - (top + bot) / 2) / ((y1 - y0) / (MAPH + 24)) * 0.8;
  }
  C.dW = d; C.zW = z;
}
function baseShot(b) {
  // 戏台：取景略偏台后、略拉远，让高的道具（楼橹、麾盖、土坡上的人）不顶到画面上沿
  if (b.vg) return { x: b.vg.P.x, z: b.vg.P.z - 3.0 + (b.vg.cz || 0), d: 50 * Math.max(1, 1.25 / (C.W / (C.H + C.off))), p: 0.54 };
  const m = b.map, w = { x: 0, z: C.zW, d: C.dW };
  if (m === 'wide') return w;
  if (m.startsWith('fit:')) {
    // 把列出的几处地方一起框进画面
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const id of m.slice(4).split(',')) { const p = S.P[id]; x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    x0 = Math.max(x0, -MAPW / 2 - 6); x1 = Math.min(x1, MAPW / 2 + 6); z0 = Math.max(z0, -MAPH / 2 - 10); z1 = Math.min(z1, MAPH / 2 + 6);
    const asp = C.W / (C.H + C.off), vis = (C.H - 60) / (C.H + C.off);
    const d = clamp(Math.max((x1 - x0 + 56) / (2 * TAN * asp * 0.86), (z1 - z0 + 44) * 0.92 / (2 * TAN * vis * 0.8)), 150, C.dW);
    return { x: (x0 + x1) / 2, z: (z0 + z1) / 2 + d * 0.012, d };
  }
  if (m.startsWith('field:')) { const p = S.P[m.slice(6)]; return { x: p.x, z: p.z + 3, d: 92 }; }
  if (m.startsWith('mid:')) { const p = S.P[m.slice(4)]; return { x: p.x, z: p.z, d: 215 }; }
  return w;
}
function shot(b, t) {
  const s = baseShot(b), cs = b.i === 0 ? b.act.start : b.t0;
  if (!b.vg && b.mvs && b.raw.follow !== false && !b.map.startsWith('field') && !b.map.startsWith('mid')) {
    // 只跟图内的行军；进出图框的（去沛、去汝南）留在全景里看，不把镜头带到图框上
    let best = null; for (const m of b.mvs) if (m.e.len > 34 && !b.map.startsWith('fit') && !S.P[m.e.place].offmap && !(m.e.from && S.P[m.e.from].offmap) && (!best || m.e.len > best.e.len)) best = m;
    if (best) {
      const e = best.e, w = sst(e.t - 0.2, e.t + 1.8, t) * (1 - sst(e.t1 + 0.6, e.t1 + 3.0, t)), st = tokenAt(best.o, t);
      s.x = lerp(s.x, clamp(st.x, -MAPW / 2, MAPW / 2), 0.8 * w); s.z = lerp(s.z, clamp(st.z, -MAPH / 2, MAPH / 2), 0.8 * w); s.d = lerp(s.d, clamp(e.len * 1.5, 170, s.d * 0.8), w);
    }
  }
  s.d *= 1 - 0.05 * clamp((t - cs) / (b.t1 - cs), 0, 1);
  if (s.p === undefined) s.p = pitchOf(s.d);
  return s;
}
export function camBeat(t) {
  const a = actAt(t); let b = a.beats[0];
  for (const x of a.beats) if (x.t0 <= t) b = x;
  return b;
}
export function autoShot(t) {
  const b = camBeat(t), cs = b.i === 0 ? b.act.start : b.t0, cur = shot(b, t), prev = S.beats[b.gi - 1];
  if (!prev) return cur;
  const pe = shot(prev, cs), T = Math.min(3.4, (b.t1 - cs) * 0.55), u0 = clamp((t - cs) / T, 0, 1), u = u0 * u0 * u0 * (u0 * (u0 * 6 - 15) + 10);
  if (u >= 1) return cur;
  const D = Math.hypot(cur.x - pe.x, cur.z - pe.z), bump = D > 45 ? Math.min(D * 0.6, 240) : 0;
  const o = { x: lerp(pe.x, cur.x, u), z: lerp(pe.z, cur.z, u), d: lerp(pe.d, cur.d, u), p: lerp(pe.p, cur.p, u) };
  if (bump) { const k = Math.sin(Math.PI * u); o.d = Math.min(o.d + bump * k, Math.max(C.dW, o.d)); o.p = lerp(o.p, Math.max(o.p, pitchOf(o.d)), k); }
  return o;
}
export function applyCamera(t, dt, snap) {
  let tgt;
  if (C.manual) {
    tgt = C.man;
    if (C.follow) { const st = C.follow(); if (st) { tgt.x = st.x; tgt.z = st.z; } }
    tgt.p = pitchOf(tgt.d);
  } else tgt = autoShot(t);
  const c = C.cur, k = snap ? 1 : 1 - Math.exp(-dt * (C.manual ? 14 : 7));
  c.x = lerp(c.x, tgt.x, k); c.z = lerp(c.z, tgt.z, k); c.d = lerp(c.d, tgt.d, k); c.p = lerp(c.p, tgt.p, k);
  const cam = C.camera;
  // 冲击震动：半秒内衰减的小抖
  let sx = 0, sy = 0; for (const t0 of S.shakes || []) { const u = t - t0; if (u >= 0 && u < 0.55) { const a = c.d * 0.012 * Math.exp(-u * 7); sx += a * Math.sin(u * 62); sy += a * 0.7 * Math.cos(u * 47); } }
  cam.position.set(c.x + sx, 0.5 + c.d * Math.sin(c.p) + sy, c.z + c.d * Math.cos(c.p));
  cam.lookAt(c.x + sx, 0.5 + sy, c.z); cam.updateMatrixWorld(); cam.getWorldDirection(C.vd);
}
const _v = new THREE.Vector3();
// 世界点 → 屏幕像素，并给出该处每单位像素数
export function project(x, y, z, out) {
  _v.set(x, y, z); const cam = C.camera;
  const depth = (x - cam.position.x) * C.vd.x + (y - cam.position.y) * C.vd.y + (z - cam.position.z) * C.vd.z;
  _v.project(cam);
  out.x = (_v.x * 0.5 + 0.5) * C.W; out.y = (-_v.y * 0.5 + 0.5) * C.H; out.ppu = (C.H + C.off) / (2 * TAN * Math.max(1, depth)); out.depth = depth;
  return out;
}
export function goManual() { if (!C.manual) { C.manual = true; C.man = { ...C.cur }; } C.follow = null; }
export function pan(dx, dy) { goManual(); const u = C.man.d * 2 * TAN / (C.H + C.off); C.man.x -= dx * u; C.man.z -= dy * u / Math.sin(C.cur.p); C.man.x = clamp(C.man.x, -MAPW / 2 - 20, MAPW / 2 + 20); C.man.z = clamp(C.man.z, -MAPH / 2 - 20, MAPH / 2 + 20); }
export function zoom(f) { const fl = C.follow; goManual(); C.follow = fl; C.man.d = clamp(C.man.d * f, 40, C.dW * 1.15); }
export function focus(x, z, d, follow) { goManual(); C.man.x = x; C.man.z = z; C.man.d = Math.min(C.man.d, d); C.follow = follow || null; }
