// 镜头：自动编排（时间的纯函数）+ 手动
import * as THREE from 'three';
import { S, X, Z, lerp, clamp, sst, tokenAt, actAt, MAPW, MAPH, MARGIN } from './data.js';
export const C = { camera: null, cur: { x: 0, z: 0, d: 600, p: 1, h: 0 }, manual: false, follow: null, off: 150, W: 1, H: 1, dW: 600, vd: new THREE.Vector3() };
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
const D2R = Math.PI / 180;
// 逐拍镜头数据（剧本节拍里的 cam）：h 朝向（度，正=镜头往东转）、p 俯角（弧度）、d 距离倍数、dx/dz 取景中心偏移、push 本拍缓推比例
function camData(b, s) {
  const c = b.raw.cam; if (!c) return s;
  if (c.at && S.P[c.at]) { s.x = S.P[c.at].x; s.z = S.P[c.at].z; }
  if (c.d) s.d *= c.d; if (c.dist) s.d = c.dist;
  s.x += c.dx || 0; s.z += c.dz || 0;
  if (c.h !== undefined) s.h = c.h * D2R; if (c.p !== undefined) s.p = c.p;
  if (c.push !== undefined) s.push = c.push; if (c.cut) s.cut = 1;
  return s;
}
// 戏台分镜：vg.cams = [[τ, dx, dz, 距离倍数, 朝向°]]，同一段戏里远、中、近景切换
function stageCam(b, s, t) {
  const v = b.vg, K = v.cams; if (!K) return s;
  let tau = 0; v.beats.forEach((x, k) => { if (t >= x.t0) tau = k + clamp((t - x.t0) / x.d, 0, 1); });
  let i = 0; while (i < K.length - 1 && K[i + 1][0] <= tau) i++;
  const k0 = K[i], k1 = K[Math.min(i + 1, K.length - 1)];
  // 两个分镜之间：前一个停住，到下一个之前 0.1 个节拍里快速滑过去（像切镜但不跳）
  const w = k1 === k0 ? 0 : sst(k1[0] - 0.1, k1[0], tau), q = j => lerp(k0[j], k1[j], w);
  s.x += q(1); s.z += q(2); s.d *= q(3); s.h = (q(4) || 0) * D2R;
  return s;
}
function shot(b, t) {
  const s = camData(b, b.vg ? stageCam(b, baseShot(b), t) : baseShot(b)), cs = b.i === 0 ? b.act.start : b.t0;

  if (!b.vg && b.mvs && b.raw.follow !== false && !b.map.startsWith('field') && !b.map.startsWith('mid')) {
    // 只跟图内的行军；进出图框的（去沛、去汝南）留在全景里看，不把镜头带到图框上
    let best = null; for (const m of b.mvs) if (m.e.len > 34 && !b.map.startsWith('fit') && !S.P[m.e.place].offmap && !(m.e.from && S.P[m.e.from].offmap) && (!best || m.e.len > best.e.len)) best = m;
    if (best) {
      const e = best.e, w = sst(e.t - 0.2, e.t + 1.8, t) * (1 - sst(e.t1 + 0.6, e.t1 + 3.0, t)), st = tokenAt(best.o, t);
      s.x = lerp(s.x, clamp(st.x, -MAPW / 2, MAPW / 2), 0.8 * w); s.z = lerp(s.z, clamp(st.z, -MAPH / 2, MAPH / 2), 0.8 * w); s.d = lerp(s.d, clamp(e.len * 1.5, 170, s.d * 0.8), w);
    }
  }
  // 停住的镜头也要缓缓推近（每拍约 8%），观众才不觉得画面卡住；冲击时再猛推一下
  let push = s.push !== undefined ? s.push : 0.08;
  s.d *= 1 - push * clamp((t - cs) / (b.t1 - cs), 0, 1);
  for (const t0 of S.shakes || []) { const u = t - t0; if (u > -0.05 && u < 1.2) s.d *= 1 - 0.06 * sst(-0.05, 0.12, u) * (1 - sst(0.4, 1.2, u)); }
  if (s.p === undefined) s.p = pitchOf(s.d);
  if (s.h === undefined) s.h = 0;
  if (s.cut) s.cutAt = cs;
  // 转了朝向时，取景中心的南北偏移（戏台“略偏台后”）跟着转
  if (s.h && b.vg) { const oz = -3.0 + (b.vg.cz || 0); s.x += Math.sin(s.h) * oz; s.z += (Math.cos(s.h) - 1) * oz; }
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
  // 剧本标了 cut 的一拍：直接切过去（配一道纸色淡入），不再拉高滑过去
  if (cur.cut) return cur;
  const D = Math.hypot(cur.x - pe.x, cur.z - pe.z), bump = D > 45 ? Math.min(D * 0.6, 240) : 0;
  const o = { x: lerp(pe.x, cur.x, u), z: lerp(pe.z, cur.z, u), d: lerp(pe.d, cur.d, u), p: lerp(pe.p, cur.p, u), h: lerp(pe.h, cur.h, u) };

  if (bump) { const k = Math.sin(Math.PI * u); o.d = Math.min(o.d + bump * k, Math.max(C.dW, o.d)); o.p = lerp(o.p, Math.max(o.p, pitchOf(o.d)), k); }
  return o;
}
export function applyCamera(t, dt, snap) {
  let tgt;
  if (C.manual) {
    tgt = C.man;
    if (C.follow) { const st = C.follow(); if (st) { tgt.x = st.x; tgt.z = st.z; } }
    tgt.p = tgt.pf !== undefined ? tgt.pf : pitchOf(tgt.d);
  } else tgt = autoShot(t);
  const cutNow = !C.manual && tgt.cut && t - tgt.cutAt < 0.12;
  const c = C.cur, k = snap || cutNow ? 1 : 1 - Math.exp(-dt * (C.manual ? 14 : 7));
  c.x = lerp(c.x, tgt.x, k); c.z = lerp(c.z, tgt.z, k); c.d = lerp(c.d, tgt.d, k); c.p = lerp(c.p, tgt.p, k); c.h = lerp(c.h || 0, tgt.h || 0, k);
  C.fade = !C.manual && tgt.cut ? 1 - sst(0, 0.45, t - tgt.cutAt) : 0;

  const cam = C.camera;
  // 冲击震动：半秒内衰减的小抖
  let sx = 0, sy = 0; for (const t0 of S.shakes || []) { const u = t - t0; if (u >= 0 && u < 0.55) { const a = c.d * 0.012 * Math.exp(-u * 7); sx += a * Math.sin(u * 62); sy += a * 0.7 * Math.cos(u * 47); } }
  const hz = c.d * Math.cos(c.p);
  cam.position.set(c.x + sx + hz * Math.sin(c.h), 0.5 + c.d * Math.sin(c.p) + sy, c.z + hz * Math.cos(c.h));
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
export function pan(dx, dy) { goManual(); const u = C.man.d * 2 * TAN / (C.H + C.off), h = C.cur.h || 0, ax = dx * u, az = dy * u / Math.sin(C.cur.p); C.man.x -= ax * Math.cos(h) + az * Math.sin(h); C.man.z -= -ax * Math.sin(h) + az * Math.cos(h); C.man.x = clamp(C.man.x, -MAPW / 2 - 20, MAPW / 2 + 20); C.man.z = clamp(C.man.z, -MAPH / 2 - 20, MAPH / 2 + 20); }
export function zoom(f) { const fl = C.follow; goManual(); C.follow = fl; C.man.d = clamp(C.man.d * f, 40, C.dW * 1.15); }
export function focus(x, z, d, follow) { goManual(); C.man.x = x; C.man.z = z; C.man.d = Math.min(C.man.d, d); C.follow = follow || null; }
// 自由镜头：转朝向、抬俯角
export function turn(dh, dp = 0) { const fl = C.follow; goManual(); C.follow = fl; C.man.h = clamp((C.man.h || 0) + dh, -1.2, 1.2); if (dp) C.man.pf = clamp((C.man.pf !== undefined ? C.man.pf : C.cur.p) + dp, 0.35, 1.25); }
// 定镜：把当前镜头写成这一拍的 cam 数据，复制到剪贴板（剧本里贴到对应节拍）
export function recordCam(b) {
  const c = C.cur, base = baseShot(b), r = v => Math.round(v * 100) / 100;
  const cam = { h: Math.round((c.h || 0) / D2R), p: r(c.p), d: r(c.d / base.d), dx: r(c.x - base.x), dz: r(c.z - base.z) };
  return { act: b.act.id, beat: b.i, cam };
}
