// 名场面戏台：圆形小台，放大的 Q 版人物按字幕节拍演出
import * as THREE from 'three';
import { S, lerp, clamp, sst, hash, SIDE } from './data.js';
import { B, mk, MAT, OUT_MID, OUT_THIN, makeFigure, makeSoldier, pose, poseHorse, makeHorse, INK, GOLD, WOOD, STEEL, WHITE } from './chibi.js';
import { groundY } from './terrain.js';
import { makeFlame } from './troops.js';
import { C } from './camera.js';

const R = 11, M = 2.6, E = 1.4;
export const ST = { stages: {}, active: null };
const basic = c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });

class Stage {
  constructor(vg, scene) {
    this.vg = vg; this.g = new THREE.Group(); this.g.visible = false; scene.add(this.g);
    const p = vg.P; this.g.position.set(p.x, groundY(p.x, p.z) + 0.9, p.z);
    const b = new B(); b.cyl(0xfbf6ea, R, R * 0.985, 0.6, 0, -0.3, 0, null, 56);
    const disc = mk(b.geo(), OUT_MID); disc.castShadow = false; disc.receiveShadow = true; this.g.add(disc);
    const rb = new B(); rb.cyl(0xe9dfc8, R * 0.93, R * 0.93, 0.02, 0, 0.012, 0, null, 56).cyl(0xfbf6ea, R * 0.915, R * 0.915, 0.02, 0, 0.022, 0, null, 56);
    const rim = new THREE.Mesh(rb.geo(), MAT); rim.receiveShadow = true; this.g.add(rim);
    this.actors = []; this.props = [];
  }
  // keys: [τ, x, z, yaw°, pose, {fall, vis, y, un, hp, hx}]
  actor(o, sc, keys) { o.fig.scale.setScalar(sc); o.tilt = 0.3; this.g.add(o.fig); const a = { o, sc, keys, ph: this.actors.length * 1.3 }; this.actors.push(a); return a; }
  prop(obj, upd, x = 0, z = 0, s = 1) { obj.position.set(x, 0, z); obj.scale.setScalar(s); this.g.add(obj); if (upd) this.props.push({ obj, upd }); return obj; }
  update(t) {
    const v = this.vg; let tau = 0;
    v.beats.forEach((b, k) => { if (t >= b.t0) tau = k + clamp((t - b.t0) / b.d, 0, 1); });
    const sc = sst(v.t0, v.t0 + 1.0, t) * (1 - sst(v.t1 - 0.7, v.t1, t));
    this.g.scale.setScalar(Math.max(0.001, sc));
    this.g.rotation.y = C.cur.h || 0; // 镜头转了，整座戏台跟着转，人物仍朝镜头；背景地图换角度
    for (const a of this.actors) {
      const K = a.keys; let i = 0; while (i < K.length - 1 && K[i + 1][0] <= tau) i++;
      const k0 = K[i], k1 = K[Math.min(i + 1, K.length - 1)], u0 = k1 === k0 ? 0 : clamp((tau - k0[0]) / (k1[0] - k0[0]), 0, 1), u = u0 * u0 * (3 - 2 * u0);
      const e0 = k0[5] || {}, e1 = k1[5] || {}, o = a.o;
      const x = lerp(k0[1], k1[1], u), z = lerp(k0[2], k1[2], u), yaw = lerp(k0[3], k1[3], Math.min(1, u * 3.5));
      o.fig.position.set(x, lerp(e0.y || 0, e1.y || 0, u), z); o.fig.rotation.y = yaw * Math.PI / 180;
      o.fall = lerp(e0.fall || 0, e1.fall || 0, u);
      o.fig.visible = e0.vis !== false && Math.hypot(x, z) < R + 0.3;
      if (!o.fig.visible) continue;
      let p = tau < K[0][0] ? 'idle' : k0[4];
      if (o.mount) {
        o.unmounted = !!e0.un; o.mount.sad.visible = !e0.nosad;
        const hx = lerp(e0.hx || 0, e1.hx || 0, u); o.mount.g.position.x = hx; o.mount.g.visible = Math.abs(hx) < 6 && Math.hypot(x + hx * a.sc, z) < R;
        const moving = (p === 'walk' || p === 'run') ;
        poseHorse(o.mount, e0.hp || (moving || hx > 0.2 && hx < 5.9 ? 'gallop' : 'stand'), t, a.ph);
        if (!o.unmounted) p = moving ? 'ride' : p === 'fight' ? 'ridefight' : p;
        pose(o, p, t, a.ph);
        if (o.unmounted) { o.inner.position.x = 1.25; o.inner.position.z = 0.3; }
      } else pose(o, p, t, a.ph);
      // 预备—出手—收势：出手前先往后一缩、压低重心，出手后上身往前多送一点再收回
      if (!o.mount) {
        const hit = STRIKE.has(k1[4]) && !STRIKE.has(k0[4]) && k1 !== k0, did = STRIKE.has(k0[4]) && K[i - 1] && !STRIKE.has(K[i - 1][4]);
        if (hit) { const w = sst(0.45, 0.85, u0) * (1 - sst(0.93, 1, u0)); o.upper.rotation.x -= 0.42 * w; o.inner.position.y -= 0.05 * w; o.head.rotation.x -= 0.15 * w; }
        if (did) { const v = clamp((tau - k0[0]) / 0.12, 0, 1), w = Math.sin(v * Math.PI) * (v < 1 ? 1 : 0); o.upper.rotation.x += 0.3 * w; }
      }
    }
    for (const p of this.props) p.upd(tau, t, p.obj);
  }
}

// ───── 道具 ─────
const P = {
  mat(c = 0xd9c39a) { const b = new B(); b.box(0x8a6a48, 2.3, 0.06, 1.7, 0, 0.03, 0).box(c, 2.1, 0.07, 1.5, 0, 0.05, 0); return mk(b.geo(), OUT_THIN); },
  screen() { const b = new B(); for (let i = -1; i <= 1; i++) b.box(0x8a4a36, 1.5, 3.2, 0.12, i * 1.5, 1.6, Math.abs(i) * 0.35, [0, -i * 0.35, 0]).box(0xf1e6cc, 1.2, 2.7, 0.14, i * 1.5, 1.65, Math.abs(i) * 0.35, [0, -i * 0.35, 0]); return mk(b.geo(), OUT_THIN); },
  canopy(col) { const b = new B(); b.cyl(0x7a2a22, 0.06, 0.06, 6.2, 0, 3.1, 0, null, 6).cone(col, 1.7, 0.7, 0, 6.3, 0).cyl(col, 1.7, 1.7, 0.42, 0, 5.75, 0, null, 14).cyl(GOLD, 1.73, 1.73, 0.1, 0, 5.52, 0, null, 14).sph(GOLD, 0.18, 0, 6.75, 0); for (let i = 0; i < 8; i++) b.box(0xc8402e, 0.1, 0.5, 0.1, Math.cos(i * 0.785) * 1.66, 5.2, Math.sin(i * 0.785) * 1.66); const g = new THREE.Group(); g.add(mk(b.geo(), OUT_THIN)); return g; },
  drum() { const b = new B(); b.box(WOOD, 2.2, 0.25, 1.5, 0, 0.7, 0).cyl(0xc8402e, 0.75, 0.75, 1.0, 0, 1.75, 0, [1.57, 0, 0], 14).cyl(0xf1e6cc, 0.7, 0.7, 1.04, 0, 1.75, 0, [1.57, 0, 0], 14).box(WOOD, 0.14, 1.0, 0.14, -0.8, 1.3, 0).box(WOOD, 0.14, 1.0, 0.14, 0.8, 1.3, 0); for (const x of [-1.1, 1.1]) b.cyl(0x5a4a3a, 0.55, 0.55, 0.14, x, 0.55, 0, [0, 0, 1.57], 12); return mk(b.geo(), OUT_THIN); },
  wagon() { const b = new B(); b.box(WOOD, 2.4, 0.5, 1.4, 0, 0.9, 0).box(0x6a5240, 1.2, 0.1, 0.1, -1.7, 0.8, 0); for (const z of [-0.8, 0.8]) b.cyl(0x5a4a3a, 0.6, 0.6, 0.14, 0.1, 0.6, z, [1.57, 0, 0], 12).cyl(WOOD, 0.14, 0.14, 0.18, 0.1, 0.6, z, [1.57, 0, 0], 8); b.sph(0xe6d7b0, 0.5, -0.5, 1.45, 0.15, 1.1, 0.8, 1).sph(0xd9c79a, 0.5, 0.45, 1.45, -0.15, 1.1, 0.8, 1).sph(0xe6d7b0, 0.42, 0, 1.95, 0, 1.1, 0.8, 1).box(0xc8402e, 0.5, 0.36, 0.5, 0.8, 1.35, 0.4); return mk(b.geo(), OUT_THIN); },
  mound(r, h, c = 0xdfd6b4) { const b = new B(); b.hemi([c, 0xf3ecd8], r, 0, 0, 0, h / r); return mk(b.geo(), OUT_MID); },
  tower() {
    const g = new THREE.Group(), b = new B();
    for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) b.cyl(WOOD, 0.09, 0.11, 3.4, x * 1.1, 1.7, z * 1.1, null, 6);
    b.box(0x6a5240, 1.5, 0.08, 0.08, 0, 1.2, 0.66, [0, 0, 0.5]).box(0x6a5240, 1.5, 0.08, 0.08, 0, 2.2, 0.66, [0, 0, -0.5]);
    b.box(WOOD, 2.0, 0.16, 2.0, 0, 3.4, 0).box(0xcdb98e, 2.0, 0.6, 0.1, 0, 3.75, 1.0).box(0xcdb98e, 0.1, 0.6, 2.0, 1.0, 3.75, 0).box(0xcdb98e, 0.1, 0.6, 2.0, -1.0, 3.75, 0).box(0xcdb98e, 2.0, 0.6, 0.1, 0, 3.75, -1.0);
    for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [-0.9, 0.9], [0.9, 0.9]]) b.cyl(WOOD, 0.06, 0.06, 1.6, x, 4.3, z, null, 6);
    b.cone(0xc9a85a, 1.75, 0.8, 0, 5.4, 0, [0, 0.785, 0]);
    g.add(mk(b.geo(), OUT_THIN)); return g;
  },
  treb() {
    const g = new THREE.Group(), b = new B();
    b.box(WOOD, 2.6, 0.22, 0.2, 0, 0.55, 0.8).box(WOOD, 2.6, 0.22, 0.2, 0, 0.55, -0.8);
    for (const z of [-0.8, 0.8]) b.box(WOOD, 0.18, 2.6, 0.18, -0.45, 1.7, z, [0, 0, -0.32]).box(WOOD, 0.18, 2.6, 0.18, 0.45, 1.7, z, [0, 0, 0.32]);
    for (const [x, z] of [[-1, -0.95], [1, -0.95], [-1, 0.95], [1, 0.95]]) b.cyl(0x5a4a3a, 0.45, 0.45, 0.14, x, 0.45, z, [1.57, 0, 0], 10);
    b.cyl(0x5a4a3a, 0.08, 0.08, 1.9, 0, 2.9, 0, [1.57, 0, 0], 6);
    g.add(mk(b.geo(), OUT_THIN));
    const arm = new THREE.Group(), ab = new B(); ab.box(WOOD, 4.4, 0.16, 0.16, 0.9, 0, 0).box(0x6a5240, 0.5, 0.3, 0.5, 3.1, -0.1, 0); for (let i = -1; i <= 1; i++) ab.cyl(0xd9c79a, 0.025, 0.025, 1.5, -1.3, -0.75, i * 0.2, null, 4);
    arm.add(mk(ab.geo(), OUT_THIN)); arm.position.y = 2.9; g.add(arm); g.userData.arm = arm; return g;
  },
  palisade(n, gap = -99) { const b = new B(); for (let i = 0; i < n; i++) { if (Math.abs(i - gap) < 1.6) continue; b.cyl(0xa98a62, 0.13, 0.15, 1.3 + hash(i) * 0.3, 0, 0.65, i * 0.42, null, 6).cone(0xa98a62, 0.13, 0.25, 0, 1.42 + hash(i) * 0.3, i * 0.42); } b.box(0x8a6a48, 0.08, 0.1, n * 0.42, 0.1, 0.85, n * 0.21); return mk(b.geo(), OUT_THIN); },
  tent() { const b = new B(); b.cone(0xe9dfc4, 3.3, 3.6, 0, 1.8, 0, null).cone(0xc8402e, 0.5, 0.5, 0, 3.75, 0).box(0x4a3a30, 1.2, 1.9, 0.3, 0.9, 0.9, 2.55, [0, 0.35, 0]).cyl(0xc8402e, 3.32, 3.32, 0.12, 0, 0.5, 0, null, 16); return mk(b.geo(), OUT_MID); },
  lamp() { const g = new THREE.Group(), b = new B(); b.cyl(0x5a4a3a, 0.3, 0.38, 0.1, 0, 0.05, 0).cyl(0x5a4a3a, 0.05, 0.05, 1.5, 0, 0.8, 0, null, 6).cyl(0x7a6a50, 0.3, 0.12, 0.16, 0, 1.6, 0); g.add(mk(b.geo(), OUT_THIN)); const f = makeFlame(1); f.position.y = 1.66; f.scale.setScalar(0.42); g.add(f); g.userData.f = f; return g; },
  granary() { const g = new THREE.Group(), b = new B(); b.cyl(0xe2cf9c, 1.25, 1.25, 1.9, 0, 1.15, 0, null, 12).cyl(0x9a7a52, 1.3, 1.3, 0.2, 0, 0.1, 0, null, 12).cone(0xc9a85a, 1.75, 1.3, 0, 2.75, 0).sph(0x9a7a52, 0.16, 0, 3.4, 0).box(0x6a5240, 0.5, 0.7, 0.1, 0, 1.0, 1.24); g.add(mk(b.geo(), OUT_THIN)); const f = makeFlame(3, 0.7); f.position.y = 2.2; f.scale.setScalar(1.5); g.add(f); g.userData.f = f; return g; },
  brazier() { const g = new THREE.Group(), b = new B(); b.cyl(0x6a6a66, 1.0, 0.6, 0.6, 0, 1.2, 0, null, 12).cyl(0x3a3430, 0.92, 0.92, 0.04, 0, 1.5, 0, null, 12); for (let i = 0; i < 3; i++) b.cyl(0x5a5a56, 0.07, 0.07, 1.1, Math.cos(i * 2.09) * 0.6, 0.5, Math.sin(i * 2.09) * 0.6, [Math.sin(i * 2.09) * 0.3, 0, -Math.cos(i * 2.09) * 0.3], 6); g.add(mk(b.geo(), OUT_THIN)); const f = makeFlame(3, 0.4); f.position.y = 1.45; f.scale.setScalar(1.0); g.add(f); g.userData.f = f; return g; },
  scrolls() { const b = new B(); b.box(0x8a6a48, 2.2, 0.9, 1.5, 0, 0.45, 0).box(0x6a5240, 2.3, 0.1, 1.6, 0, 0.92, 0); for (let i = 0; i < 9; i++) b.cyl(i % 3 ? 0xd9c79a : 0xc9b27a, 0.16, 0.16, 1.1, -0.75 + (i % 4) * 0.5 + (i > 3 ? 0.2 : 0), 1.12 + Math.floor(i / 4) * 0.28, (hash(i) - 0.5) * 0.3, [1.57, 0, hash(i + 3) * 0.3], 8); for (let i = 0; i < 4; i++) b.cyl(0xd9c79a, 0.16, 0.16, 1.1, 1.7 + hash(i) * 0.8, 0.16, 0.7 - i * 0.5, [1.57, 0, 1.2 + hash(i + 7)], 8); return mk(b.geo(), OUT_THIN); },
  scroll() { const b = new B(); b.cyl(0xd9c79a, 0.17, 0.17, 1.0, 0, 0, 0, [0, 0, 1.57], 8).cyl(0xc8402e, 0.18, 0.18, 0.12, 0, 0, 0, [0, 0, 1.57], 8); return mk(b.geo(), OUT_THIN); },
  stone() { const b = new B(); b.sph(0x8f8f8a, 0.36, 0, 0, 0, 1, 0.9, 1); return mk(b.geo(), OUT_THIN); },
  trench(len) { const b = new B(); b.box(0x5a4a3a, 0.9, 0.05, len, 0, 0.04, len / 2).box(0xcdb98e, 0.35, 0.3, len, -0.65, 0.12, len / 2).box(0xcdb98e, 0.3, 0.22, len, 0.62, 0.1, len / 2); return mk(b.geo(), OUT_THIN); },
  dirt() { const b = new B(); b.hemi(0xb89a6e, 0.55, 0, 0, 0, 0.7); return mk(b.geo(), OUT_THIN); },
  puff() { const b = new B(); b.sph(0xeee6d2, 0.5, 0, 0.4, 0).sph(0xeee6d2, 0.36, 0.5, 0.3, 0.1).sph(0xeee6d2, 0.36, -0.5, 0.3, 0); return mk(b.geo(), OUT_THIN); },
  arrow() { const b = new B(); b.cyl(INK, 0.03, 0.03, 1.1, 0, 0, 0, [0, 0, 1.57], 4).cone(INK, 0.07, 0.2, 0.6, 0, 0, [0, 0, -1.57]); return new THREE.Mesh(b.geo(), MAT); },
};
const sol = (side, kind, v, horse) => makeSoldier(side, kind, v, horse);
const STRIKE = new Set(['fight', 'strike', 'throw', 'ridefight']);
const fallZ = (obj, k, dir = -1) => { obj.rotation.z = dir * k * 1.45; };
const arc = (obj, u, a, b, h) => { obj.position.set(lerp(a[0], b[0], u), lerp(a[1], b[1], u) + Math.sin(u * Math.PI) * h, lerp(a[2], b[2], u)); };

// ───── 六段戏 ─────
const flameProp = (s, x, z, sc, f0, f1, n = 3) => s.prop(makeFlame(n, 0.6), (tau, t, o) => o.userData.upd(t + x, sst(f0, f0 + 0.12, tau) * (1 - sst(f1, f1 + 0.15, tau))), x, z, sc);
P.bed = () => { const b = new B(); b.box(0x8a6a48, 4.6, 0.5, 2.6, 0, 0.45, 0).box(0x6a5240, 4.8, 0.14, 2.8, 0, 0.75, 0).box(0xd9c39a, 4.4, 0.12, 2.4, 0, 0.86, 0).box(0x3f9c8c, 2.6, 0.3, 2.4, -0.9, 0.98, 0.02).box(0xf3eee2, 0.9, 0.3, 1.5, 1.7, 1.02, 0).box(0x8a6a48, 0.2, 1.9, 2.8, 2.4, 0.95, 0); for (const [x, z] of [[-2.1, -1.1], [2.1, -1.1], [-2.1, 1.1], [2.1, 1.1]]) b.box(0x6a5240, 0.26, 0.4, 0.26, x, 0.2, z); return mk(b.geo(), OUT_THIN); };
P.pile = () => { const b = new B(); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.3 + (i % 3) * 0.42; b.box(i % 2 ? 0x7c8387 : 0x5f666a, 0.8, 0.5, 0.6, Math.cos(a) * r, 0.25 + (i % 3 === 0 ? 0.5 : 0), Math.sin(a) * r * 0.7, [0, a, hash(i) * 0.5]); } b.cyl(GOLD, 0.5, 0.5, 0.06, -0.9, 0.5, 0.5, [1.1, 0, 0.4], 12).cyl(GOLD, 0.5, 0.5, 0.06, 0.95, 0.4, 0.4, [1.2, 0.5, -0.3], 12).hemi(0x7c8387, 0.4, 0.1, 0.95, 0.1, 0.8); return mk(b.geo(), OUT_THIN); };
P.rack = () => { const b = new B(); b.box(WOOD, 2.6, 0.12, 0.12, 0, 1.7, 0).box(WOOD, 0.12, 1.8, 0.12, -1.2, 0.9, 0).box(WOOD, 0.12, 1.8, 0.12, 1.2, 0.9, 0); for (let i = -2; i <= 2; i++) b.cyl(WOOD, 0.04, 0.04, 2.6, i * 0.5, 1.4, 0.12, [0.12, 0, 0], 6).cone(STEEL, 0.09, 0.36, i * 0.5, 2.85, -0.05); return mk(b.geo(), OUT_THIN); };
P.gate = () => { const b = new B(); b.box(0xd6cab0, 5.4, 2.4, 1.0, 0, 1.2, 0).box(0x4a3a30, 1.5, 1.7, 1.06, 0, 0.85, 0).box(0x4f968f, 6.0, 0.22, 1.5, 0, 2.5, 0).box(0xc8452f, 3.6, 0.8, 0.8, 0, 3.0, 0).cone(0x4f968f, 2.9, 1.0, 0, 3.9, 0, [0, 0.785, 0], 0.45); return mk(b.geo(), OUT_MID); };
const BUILD = {
  // 陆逊按剑：左边年轻的大都督，右边一排不服气的老将
  sword(s) {
    s.prop(P.tent(), null, -6.2, -4.6, 0.8); s.prop(P.canopy(SIDE.wu), null, -5.6, -0.6, 0.72); s.prop(P.rack(), null, 1.5, -6.2, 0.9);
    s.actor(makeFigure('luxun'), M, [[0, -3.3, 0.9, 50, 'hilt'], [0.86, -3.3, 0.9, 50, 'hilt'], [1.0, -3.0, 1.0, 50, 'talk'], [1.5, -3.0, 1.0, 50, 'point'], [1.82, -3.0, 1.0, 50, 'hilt']]);
    const gs = [['handang', 1.6, -1.6, 2.1], ['panzhang', 4.6, 0.6, 2.1], ['xusheng', 7.4, -1.4, 2.0], ['zhuran', 2.6, 3.8, 2.1]];
    gs.forEach(([k, x, z, sc], i) => s.actor(makeFigure(k), sc, [[0, x, z, i % 2 ? 25 : -5, 'idle'], [0.25 + i * 0.07, x, z, i % 2 ? 40 : -75, 'talk'], [0.75, x, z, i % 2 ? 20 : -10, 'idle'], [0.98 + i * 0.03, x, z, -50, 'idle'], [1.5, x, z, -50, 'idle']]));
    s.actor(sol('wu', 'flag', 0), E, [[0, -7.4, 2.2, 35, 'idle']]); s.actor(sol('wu', 'pike', 1), E, [[0, -1.2, -4.6, 10, 'idle']]); s.actor(sol('wu', 'pike', 0), E, [[0, 8.2, 2.6, -40, 'idle']]);
  },
  // 平地诱敌：吴班在平地上扎营叫阵，山谷里藏着伏兵；陆逊拦住众将
  lure(s) {
    s.prop(P.mound(3.2, 2.5, 0xb7d3cb), null, 4.2, -6.4); s.prop(P.mound(2.6, 2.0, 0xa9cdc3), null, 8.2, -3.4); s.prop(P.mound(2.2, 1.6, 0xb7d3cb), null, 0.4, -7.8);
    const pal = s.prop(P.palisade(9), null, 1.2, 0.2); pal.rotation.y = 0.25; s.prop(P.tent(), null, 5.4, 1.6, 0.55);
    s.actor(makeFigure('wuban'), M * 0.92, [[0, 3.0, 3.4, -55, 'wave'], [0.55, 3.0, 3.4, -55, 'point'], [0.96, 3.0, 3.4, -55, 'wave'], [1.25, 3.0, 3.4, 30, 'idle'], [1.6, 3.0, 3.4, -40, 'idle']]);
    [[5.6, 4.6], [6.6, -0.4], [3.4, 6.0]].forEach(([x, z], i) => s.actor(sol('shu', i ? 'pike' : 'flag', i % 2), E, [[0, x, z, -55, i ? 'cheer' : 'idle'], [1.0, x, z, -55, 'idle']]));
    // 伏兵：先藏在山后，第二拍由刘备带着从谷里走出来
    [[2.2, -4.2], [3.6, -3.0], [5.4, -4.0], [6.6, -2.4], [1.4, -2.6], [7.6, -5.0]].forEach(([x, z], i) => s.actor(sol('shu', i % 3 === 2 ? 'shield' : 'pike', i % 2), E, [[0, x + 2.6, z - 4.2, -30, 'crouch', { vis: false }], [1.12 + i * 0.03, x + 2.6, z - 4.2, -30, 'walk'], [1.5 + i * 0.03, x, z, -30, 'idle']]));
    s.actor(makeFigure('liubei'), M * 0.9, [[0, 6.6, -8.4, -30, 'idle', { vis: false }], [1.1, 6.6, -8.4, -30, 'walk'], [1.5, 0.2, -3.6, -25, 'idle']]);
    s.actor(makeFigure('luxun'), M, [[0, -4.6, 1.6, 40, 'idle'], [0.42, -4.6, 1.6, 40, 'wave'], [0.9, -4.6, 1.6, 40, 'idle'], [1.3, -4.6, 1.6, 20, 'talk'], [1.75, -4.6, 1.6, 40, 'point']]);
    [['panzhang', -7.4, 4.0], ['xusheng', -2.4, 4.6], ['handang', -7.8, -0.6]].forEach(([k, x, z], i) => s.actor(makeFigure(k), 2.0, [[0, x, z, 60, 'idle'], [0.2 + i * 0.05, x + 0.8, z, 62, 'fight'], [0.62, x + 0.8, z, 62, 'fight'], [0.75, x, z, 55, 'idle'], [1.3, x, z, 30 - i * 35, 'idle'], [1.6, x, z, 55, 'idle']]));
  },
  // 火攻：先攻一营不利；再每人一把茅草，点着木栅
  torch(s) {
    const pal = s.prop(P.palisade(22), null, 4.4, -5.6); pal.rotation.y = -0.5; s.prop(P.tent(), null, 6.6, -2.6, 0.6); s.prop(P.tent(), null, 7.2, 3.0, 0.5); s.prop(P.tower(), null, 5.0, -5.6, 0.62);
    [[5.6, -2.6], [4.6, 0.4], [3.8, 3.4], [6.8, 0.6]].forEach(([x, z], i) => s.actor(sol('shu', i % 2 ? 'shield' : 'pike', i % 2), E, [[0, x, z, -60, 'guard'], [0.2, x, z, -60, 'fight'], [0.62, x, z, -60, 'cheer'], [1.0, x, z, -60, 'guard'], [1.5, x, z, -60, 'guard'], [1.62 + i * 0.03, x, z, 60, 'run'], [1.95, x + 9, z, 60, 'run']]));
    // 第一拍：强攻被打回，两个倒下
    [[1.6, -3.2], [0.8, -0.2], [-0.4, 3.0], [-1.2, -1.2]].forEach(([x, z], i) => s.actor(sol('wu', i % 2 ? 'shield' : 'pike', i % 2), E, i < 2
      ? [[0, -13, z, 60, 'run'], [0.22 + i * 0.03, x, z, 60, 'fight'], [0.5, x, z, 60, 'fight', { fall: 0 }], [0.58, x - 0.4, z, 60, 'idle', { fall: 1 }], [0.97, x - 0.4, z, 60, 'idle', { fall: 1 }], [1.0, x - 0.4, z, 60, 'idle', { fall: 1, vis: false }]]
      : [[0, -13, z, 60, 'run'], [0.24 + i * 0.03, x, z, 60, 'fight'], [0.55, x, z, 60, 'fight'], [0.6, x, z, -60, 'run'], [0.8, -6.2, z, -60, 'run'], [0.86, -6.2, z, 50, 'idle'], [1.0, -6.2, z, 50, 'idle', { vis: false }]]));
    // 第二拍：每人一把茅草
    [[2.2, -3.6], [1.4, -1.2], [0.6, 1.4], [-0.4, 3.8], [-1.2, -2.2], [-2.0, 1.6]].forEach(([x, z], i) => {
      s.actor(sol('wu', 'thatch', i % 2), E, [[0, -13, z, 60, 'idle', { vis: false }], [1.0, -13, z, 60, 'run'], [1.3 + i * 0.03, x, z, 60, 'cheer'], [1.42 + i * 0.03, x, z, 60, 'cheer', { vis: false }]]);
      s.actor(sol('wu', 'torch', i % 2), E, [[0, x, z, 60, 'idle', { vis: false }], [1.42 + i * 0.03, x, z, 60, 'strike'], [1.7, x, z, 60, 'cheer']]);
    });
    for (let i = 0; i < 6; i++) flameProp(s, 4.2 - i * 0.74, -4.6 + i * 1.36, 1.25, 1.46 + i * 0.04, 9);
    flameProp(s, 6.6, -2.4, 1.9, 1.68, 9, 4); flameProp(s, 7.2, 3.0, 1.6, 1.76, 9, 4);
    s.actor(makeFigure('luxun'), M, [[0, -5.6, 1.8, 50, 'point'], [0.3, -5.6, 1.8, 50, 'idle'], [0.86, -5.6, 1.8, 30, 'talk'], [1.0, -5.6, 1.8, 50, 'point'], [1.35, -5.6, 1.8, 50, 'idle']]);
    s.actor(makeFigure('handang'), 2.1, [[0, -8.4, -1.2, 55, 'idle'], [0.62, -8.4, -1.2, 75, 'talk'], [1.0, -8.4, -1.2, 55, 'idle'], [1.7, -8.4, -1.2, 55, 'cheer']]);
    s.actor(makeFigure('panzhang'), 2.1, [[0, -8.0, 4.4, 55, 'idle'], [0.66, -8.0, 4.4, 10, 'talk'], [1.0, -8.0, 4.4, 55, 'idle'], [1.7, -8.0, 4.4, 55, 'cheer']]);
  },
  // 马鞍山：刘备在山上，兵围着他；吴军四面攻上来；夜里刘备逃走；傅肜断后
  hill(s) {
    s.prop(P.mound(4.6, 3.5, 0xbcd6c4), null, 0.6, -3.8); s.prop(P.mound(2.6, 1.9, 0xc9decf), null, -3.6, -5.6); s.prop(P.mound(2.4, 1.6, 0xc9decf), null, 4.8, -5.8);
    const cp = s.prop(P.canopy(SIDE.shu), (tau, t, o) => { fallZ(o, sst(1.25, 1.5, tau), 1); o.visible = tau < 1.75; }, 2.4, -4.2, 0.6); cp.position.y = 3.0;
    s.actor(makeFigure('liubei'), M * 0.9, [[0, 0.4, -3.6, 10, 'point', { y: 3.3 }], [0.5, 0.4, -3.6, -20, 'point', { y: 3.3 }], [1.0, 0.4, -3.6, 0, 'idle', { y: 3.3 }], [1.15, 0.4, -3.6, -70, 'run', { y: 3.3 }], [1.5, -5.0, -6.0, -70, 'run', { y: 0 }], [1.8, -12.5, -6.4, -70, 'run'], [3, -12.5, -6.4, -70, 'run', { vis: false }]]);
    [[-3.4, 0.6], [-0.6, 1.9], [2.6, 1.6], [5.0, -0.2], [-5.0, -2.6], [6.0, -3.6]].forEach(([x, z], i) => s.actor(sol('shu', i % 2 ? 'shield' : 'pike', i % 2), E,
      [[0, x, z, x < 0 ? -50 : 50, 'guard'], [0.3, x, z, x < 0 ? -50 : 50, 'fight'], [0.55 + i * 0.07, x, z, x < 0 ? -50 : 50, 'fight', { fall: 0 }], [0.63 + i * 0.07, x, z, 0, 'idle', { fall: 1 }], [1.9, x, z, 0, 'idle', { fall: 1 }], [2.0, x, z, 0, 'idle', { fall: 1, vis: false }]]));
    [[-12, 1.4, -6.2, 1.0], [-12, 5.0, -3.0, 4.2], [13, 0.8, 7.6, 0.4], [13, 5.2, 5.4, 4.0], [-12, -3.4, -7.6, -3.0], [13, -4.0, 8.4, -3.4]].forEach(([x0, z0, x, z], i) => s.actor(sol('wu', i % 3 === 0 ? 'torch' : i % 2 ? 'shield' : 'pike', i % 2), E,
      [[0, x0, z0, x0 < 0 ? 60 : -60, 'run'], [0.3 + i * 0.03, x, z, x0 < 0 ? 60 : -60, 'fight'], [1.0, x, z, x0 < 0 ? 60 : -60, 'fight'], [1.35, x, z, x0 < 0 ? 60 : -60, 'cheer'], [1.95, x, z, x0 < 0 ? 40 : -40, 'idle'], [2.0, x, z, 0, 'idle', { vis: false }]]));
    flameProp(s, -7.4, -4.6, 1.3, 0.2, 1.9); flameProp(s, 8.2, -1.2, 1.2, 0.35, 1.9); flameProp(s, 4.4, -7.0, 1.0, 0.5, 1.9);
    // 第三拍：傅肜
    s.actor(makeFigure('furong'), M, [[0, 0.6, 1.6, -40, 'idle', { vis: false }], [1.98, 0.6, 1.6, -40, 'fight'], [2.36, 0.6, 1.6, -40, 'guard'], [2.5, 0.6, 1.6, -45, 'strike'], [2.82, 0.6, 1.6, -45, 'fight', { fall: 0 }], [2.93, 0.9, 1.6, -20, 'idle', { fall: 1 }]]);
    [[3.2, 3.4], [3.6, -0.6], [-1.6, 3.8]].forEach(([x, z], i) => s.actor(sol('shu', i ? 'pike' : 'shield', i % 2), E, [[0, x, z, -50, 'idle', { vis: false }], [1.98, x, z, -50, 'fight'], [2.12 + i * 0.07, x, z, -50, 'fight', { fall: 0 }], [2.2 + i * 0.07, x, z, -20, 'idle', { fall: 1 }]]));
    s.actor(makeFigure('officer_wu'), 2.2, [[0, -5.2, 2.4, 55, 'idle', { vis: false }], [1.98, -5.2, 2.4, 55, 'guard'], [2.3, -5.2, 2.4, 55, 'talk'], [2.52, -5.2, 2.4, 55, 'idle'], [2.7, -4.2, 2.2, 55, 'fight'], [2.9, -4.2, 2.2, 55, 'idle']]);
    [[-3.6, -1.0], [-4.4, 5.2], [-7.4, 0.6], [5.4, 5.8], [7.6, 1.8]].forEach(([x, z], i) => s.actor(sol('wu', i % 2 ? 'shield' : 'pike', i % 2), E, [[0, x, z, x < 0 ? 55 : -55, 'idle', { vis: false }], [1.98, x, z, x < 0 ? 55 : -55, 'fight'], [2.3, x, z, x < 0 ? 55 : -55, 'guard'], [2.62, x, z, x < 0 ? 55 : -55, 'fight'], [2.9, x, z, x < 0 ? 55 : -55, 'idle']]));
  },
  // 烧铙铠断后：驿人把铙和铠甲堆在山路上点着，追兵过不来
  armor(s) {
    s.prop(P.mound(3.4, 2.6, 0xb7d3cb), null, -1.0, -7.4); s.prop(P.mound(2.8, 2.2, 0xa9cdc3), null, 5.2, -6.6); s.prop(P.mound(2.2, 1.5, 0xb7d3cb), null, -6.6, -5.6);
    s.prop(P.pile(), null, 1.6, 0.6, 2.1); flameProp(s, 1.6, 0.9, 2.3, 0.4, 9, 5);
    s.actor(makeFigure('liubei', { horse: 0x8a6a4a }), M * 0.85, [[0, -1.6, -2.2, -70, 'run'], [0.42, -13, -3.4, -70, 'run'], [1, -13, -3.4, -70, 'run', { vis: false }]]);
    [[-0.6, 2.0], [0.2, -1.4]].forEach(([x, z], i) => s.actor(sol('shu', 'none', i), E, [[0, x + 1.2, z, 60, 'throw'], [0.36, x + 1.2, z, 60, 'throw'], [0.44, x, z, 60, 'strike'], [0.6, x, z, -70, 'run'], [0.95, -13, z - 2, -70, 'run']]));
    s.actor(sol('shu', 'torch', 1), E, [[0, -2.2, 0.4, 60, 'idle'], [0.3, -0.2, 0.6, 60, 'strike'], [0.5, -0.2, 0.6, -70, 'run'], [0.9, -13, -1, -70, 'run']]);
    s.actor(makeFigure('sunhuan'), M * 0.9, [[0, 13, 1.0, -60, 'run', { vis: false }], [0.5, 13, 1.0, -60, 'run'], [0.72, 6.0, 1.2, -60, 'guard'], [0.85, 6.0, 1.2, -60, 'point']]);
    [[7.6, -1.6], [8.2, 3.4], [5.2, 4.4]].forEach(([x, z], i) => s.actor(sol('wu', i % 2 ? 'shield' : 'pike', i % 2), E, [[0, 13, z, -60, 'run', { vis: false }], [0.52 + i * 0.03, 13, z, -60, 'run'], [0.76 + i * 0.03, x, z, -60, 'crouch']]));
  },
  // 白帝托孤
  entrust(s) {
    s.prop(P.screen(), null, 4.6, -4.4); s.prop(P.bed(), null, 3.6, -0.4, 1.25);
    s.prop(P.lamp(), (tau, t, o) => o.userData.f.userData.upd(t, 1), -0.4, -4.2, 1.5); s.prop(P.lamp(), (tau, t, o) => o.userData.f.userData.upd(t + 2, 1), 8.4, 1.6, 1.3);
    s.actor(makeFigure('liubei_sick'), M, [[0, 3.6, -0.3, -42, 'sitpoint', { y: 1.15 }], [0.85, 3.6, -0.3, -42, 'sit', { y: 1.15 }], [1.5, 3.6, -0.3, -42, 'sitpoint', { y: 1.15 }], [1.85, 3.6, -0.3, -42, 'sit', { y: 1.15 }]]);
    s.actor(makeFigure('zhuge'), M, [[0, -9, 1.4, 40, 'walk'], [0.12, -2.2, 1.6, 36, 'idle'], [0.5, -2.2, 1.6, 36, 'bow'], [0.95, -2.2, 1.6, 36, 'idle'], [1.02, -1.6, 1.6, 32, 'kneel'], [1.12, -1.6, 1.6, 32, 'weep'], [1.5, -1.6, 1.6, 32, 'kneel']]);
    s.actor(makeFigure('liyan'), 2.1, [[0, -6.2, -1.8, 40, 'idle'], [1.02, -6.2, -1.8, 40, 'kneel']]);
    s.actor(sol('shu', 'none', 0), E, [[0, -6.4, 3.6, 45, 'bow'], [1.05, -6.4, 3.6, 45, 'kneel']]); s.actor(sol('shu', 'pike', 1), E, [[0, 8.6, -1.6, -30, 'idle']]);
  },
};

export function buildStages(scene) { for (const v of S.vgs) { const s = new Stage(v, scene); BUILD[v.id](s); ST.stages[v.id] = s; } }
export function updateStages(t) {
  ST.active = null;
  for (const s of Object.values(ST.stages)) {
    const on = t >= s.vg.t0 && t < s.vg.t1; s.g.visible = on;
    if (on) { s.update(t); ST.active = s; }
  }
  return ST.active;
}
