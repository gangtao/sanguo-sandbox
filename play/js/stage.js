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
  river() { const b = new B(); b.box(0x9cc9c4, 17, 0.04, 4.2, 0, 0.03, 0).box(0xbfe0d8, 16.6, 0.05, 0.25, 0, 0.05, -1.2).box(0xbfe0d8, 16.6, 0.05, 0.2, 0, 0.05, 0.9); const m = mk(b.geo(), OUT_THIN); m.castShadow = false; return m; },
  boat() { const b = new B(); b.box(WOOD, 3.2, 0.4, 1.2, 0, 0.25, 0).box(0x6a5240, 3.4, 0.12, 1.35, 0, 0.48, 0).box(WOOD, 0.6, 0.5, 1.3, 1.5, 0.35, 0, [0, 0, 0.3]).cyl(0x6a5240, 0.04, 0.04, 2.4, 0.2, 1.6, 0, null, 6); return mk(b.geo(), OUT_THIN); },
  arrow() { const b = new B(); b.cyl(INK, 0.03, 0.03, 1.1, 0, 0, 0, [0, 0, 1.57], 4).cone(INK, 0.07, 0.2, 0.6, 0, 0, [0, 0, -1.57]); return new THREE.Mesh(b.geo(), MAT); },
};
const sol = (side, kind, v, horse) => makeSoldier(side, kind, v, horse);
const STRIKE = new Set(['fight', 'strike', 'throw', 'ridefight']);
const fallZ = (obj, k, dir = -1) => { obj.rotation.z = dir * k * 1.45; };
const arc = (obj, u, a, b, h) => { obj.position.set(lerp(a[0], b[0], u), lerp(a[1], b[1], u) + Math.sin(u * Math.PI) * h, lerp(a[2], b[2], u)); };

// ───── 八段戏 ─────
const BUILD = {
  tianfeng(s) {
    s.prop(P.screen(), null, 4.2, -3.6); s.prop(P.mat(), null, 3.4, -0.3, 1.5);
    s.actor(makeFigure('yuanshao'), M, [[0, 3.4, -0.3, -38, 'sit'], [0.3, 3.4, -0.3, -38, 'sitwave'], [0.52, 3.4, -0.3, 20, 'sit']]);
    s.actor(makeFigure('tianfeng'), M, [[0, -3.4, 1.0, 55, 'talk'], [0.5, -3.4, 1.0, 55, 'strike']]);
    s.actor(sol('yuan', 'pike', 0), E, [[0, 7.6, 1.6, -30, 'idle']]); s.actor(sol('yuan', 'pike', 1), E, [[0, 0.6, -4.6, 0, 'idle']]);
    s.prop(P.puff(), (tau, t, o) => { const c = (t * 1.5) % 1; o.visible = tau > 0.5 && c > 0.97 || tau > 0.5 && c < 0.3; const k = c > 0.9 ? 0 : c / 0.3; o.scale.setScalar(0.6 + k * 1.2); o.position.y = k * 0.5; }, -1.1, 2.3);
  },
  yanliang(s) {
    const can = s.prop(P.canopy(SIDE.yuan), (tau, t, o) => fallZ(o, sst(0.52, 0.66, tau)), 5.3, -1.6);
    s.prop(P.drum(), null, 7.4, -3.8, 1.1);
    s.actor(makeFigure('yanliang'), M, [[0, 3.6, 0, -20, 'idle'], [0.26, 3.6, 0, -62, 'guard'], [0.44, 3.6, 0, -62, 'fight'], [0.47, 3.6, 0, -62, 'idle', { fall: 0 }], [0.55, 4.0, 0.3, -30, 'idle', { fall: 1 }]]);
    s.actor(makeFigure('guanyu'), M, [[0, -14, 0.8, 65, 'run'], [0.16, -14, 0.8, 65, 'run'], [0.41, 0.4, 0.7, 65, 'fight'], [0.53, 0.4, 0.7, 65, 'idle'], [0.62, 0.4, 0.7, -62, 'run'], [0.84, -2.6, 1.6, -62, 'idle'], [0.9, -2.6, 1.6, -12, 'idle']]);
    const fr = [[-5, 0.2, -5.5, -4.6], [-3, 1.6, -3.2, -5.6], [-1.2, -0.4, -0.8, -5.2], [-6.6, 1.9, -7.6, 3.6], [-2.2, 2.7, -5.4, 5.4], [-4.2, -1.4, -8, -2.6]];
    fr.forEach(([x, z, x2, z2], i) => s.actor(sol('yuan', i % 2 ? 'shield' : 'pike', i % 2), E, [[0, x, z, -50, 'guard'], [0.17 + i * 0.012, x, z, -50, 'run'], [0.34, x2, z2, 40, 'crouch'], [1.0 + i * 0.05, x2, z2, 60, 'run'], [1.6 + i * 0.05, 14, z2 * 1.3, 60, 'run']]));
    [[6.2, 1.8], [6.9, -1.2], [8.6, 0.4], [5.4, 3.6]].forEach(([x, z], i) => s.actor(sol('yuan', i === 1 ? 'flag' : 'pike', i % 2), E, [[0, x, z, -40, 'idle'], [0.56, x, z, -40, 'crouch'], [1.02 + i * 0.06, x, z, 60, 'run'], [1.5 + i * 0.08, 14, z * 1.5, 60, 'run']]));
    s.actor(makeFigure('zhangliao'), M * 0.88, [[0, -14, -2.6, 65, 'run'], [0.82, -14, -2.6, 65, 'run'], [1.25, 1.6, -3.6, 62, 'fight'], [1.7, 1.6, -3.6, 40, 'idle']]);
    [[-8, -4.6], [-9.6, 3.6]].forEach(([x, z], i) => s.actor(sol('cao', 'pike', i, 0x7a6250), E, [[0, -14, z, 65, 'run'], [0.9 + i * 0.08, -14, z, 65, 'run'], [1.35 + i * 0.08, x + 3, z, 62, 'fight'], [1.75, x + 3, z, 40, 'idle']]));
  },
  yanjin(s) {
    s.prop(P.mound(3.6, 1.3), null, -5.8, -1.4);
    s.actor(makeFigure('caocao'), M, [[0, -5.4, -0.9, 30, 'idle', { y: 1.15 }], [1.0, -5.4, -0.9, 30, 'point', { y: 1.15 }], [1.4, -5.4, -0.9, 30, 'idle', { y: 1.15 }], [2.62, -5.4, -0.9, 40, 'point', { y: 1.15 }], [3.5, -5.4, -0.9, 30, 'idle', { y: 1.15 }], [3.7, -5.4, -0.9, 20, 'laugh', { y: 1.15 }]]);
    s.actor(sol('cao', 'none', 1), E, [[0, -8.0, -2.2, 60, 'point', { y: 0.9 }], [1.0, -8.0, -2.2, 20, 'idle', { y: 0.9 }]]);
    [[-1.2, -3.2], [-2.6, 3.4], [0.6, 4.6], [-6.4, 4.4]].forEach(([x, z], i) => {
      const tx = 3.2 + (i % 2) * 2.6 + i * 0.4, tz = [-1.4, 1.2, 3.2, 0.2][i];
      s.actor(sol('cao', 'pike', i % 2, [0x7a6250, 0x5a4a40, 0xb8a890, 0x8a5a3a][i]), E, [[0, x, z, 25, 'idle'], [1.12 + i * 0.05, x, z, 25, 'idle', { un: 1, nosad: 1, hp: 'graze' }], [2.72 + i * 0.03, x, z, 62, 'idle'], [3.0, x, z, 62, 'run'], [3.36, tx, tz, 62, 'fight'], [3.75, tx + 0.6, tz, 40, 'cheer']]);
    });
    [[2.6, 1.4], [5.4, 2.9], [6.6, -0.2]].forEach(([x, z], i) => { const w = P.wagon(); s.prop(w, (tau, t, o) => { const u = sst(1.0 + i * 0.1, 1.45 + i * 0.1, tau); o.position.x = lerp(-13, x, u); o.visible = o.position.x > -R + 1; }, x, z, 0.95); w.rotation.y = (i - 1) * 0.25; });
    s.actor(makeFigure('wenchou'), M, [[0, 15, -1.6, -65, 'run'], [2.02, 15, -1.6, -65, 'run'], [2.36, 4.4, -2.0, -62, 'idle'], [2.6, 4.4, -2.0, -40, 'point'], [3.2, 4.4, -2.0, -62, 'fight'], [3.42, 4.6, -1.6, -62, 'idle', { fall: 0, hx: 0 }], [3.56, 4.2, -0.6, -30, 'idle', { fall: 1, hx: 2 }], [3.9, 4.2, -0.6, -30, 'idle', { fall: 1, hx: 6 }]]);
    [[1.6, 2.9, 0], [4.2, 0.6, 1], [7.4, 1.6, 0], [8.0, -2.4, 0], [4.4, 4.4, 1], [6.2, -3.6, 0]].forEach(([x, z, dies], i) => {
      const k = [[0, 15, z, -62, 'run'], [2.05 + i * 0.04, 15, z, -62, 'run'], [2.42 + i * 0.04, x, z, i % 2 ? 50 : -55, 'grab'], [3.22 + i * 0.03, x, z, 62, 'grab']];
      if (dies) k.push([3.4, x, z, 30, 'idle', { fall: 0, hx: 0 }], [3.52, x, z, 30, 'idle', { fall: 1, hx: 2.5 }], [3.8, x, z, 30, 'idle', { fall: 1, hx: 6 }]);
      else k.push([3.3 + i * 0.03, x, z, 62, 'run'], [3.75, 15, z * 1.3, 62, 'run']);
      s.actor(sol('yuan', 'pike', i % 2, [0x6a5a50, 0x9a7a5a, 0x4a4038][i % 3]), E, k);
    });
  },
  towers(s) {
    const pal = s.prop(P.palisade(26), null, -1.6, -5.4); pal.rotation.y = 0.2;
    const TW = [[4.2, -1.8, 1.72], [7.4, 0.8, 2.3], [4.4, 4.0, 2.78]];
    TW.forEach(([x, z, tf], i) => {
      s.prop(P.mound(2.3, 1.0, 0xd8c9a0), null, x, z);
      const tw = P.tower(), ar = sol('yuan', 'bow', i % 2); ar.fig.scale.setScalar(1.7); ar.fig.position.set(0, 3.5, 0.2); ar.fig.rotation.y = -1.0; ar.tilt = 0.15; tw.add(ar.fig);
      s.prop(tw, (tau, t, o) => { const k = sst(tf, tf + 0.16, tau); o.rotation.z = -k * 1.5; o.rotation.x = k * 0.3; o.position.y = 0.9 - k * 0.5; ar.fig.visible = k < 0.5; pose(ar, 'shoot', t, i); o.scale.setScalar(0.92 * (1 - 0.25 * k)); }, x, z, 0.92);
    });
    [[-3.6, -2.2], [-6.6, 0.2], [-3.2, 2.2], [-7.4, 3.6], [-5.2, -4.6]].forEach(([x, z], i) => s.actor(sol('cao', 'shield', i % 2), E, [[0, x, z, 40, 'crouch'], [1.78, x, z, 40, 'idle'], [2.32, x, z, 40, 'cheer'], [3.0, x, z, 40, i < 2 ? 'guard' : 'idle']]));
    for (let i = 0; i < 10; i++) s.prop(P.arrow(), (tau, t, o) => {
      const tw = TW[i % 3], u = (t * 0.55 + i * 0.37) % 1; o.visible = tau < tw[2] - 0.02 && tau < 1.9 && sst(0, 0.1, tau) > 0.5;
      const tx = -3 - (i * 1.7 % 5), tz = -4 + (i * 2.3 % 8); arc(o, u, [tw[0] - 0.6, 4.4, tw[1]], [tx, 0.3, tz], 2.2); o.rotation.set(0, Math.PI + Math.atan2(tz - tw[1], -(tx - tw[0])) * 0, 0.5 - u * 1.3); o.rotation.y = Math.PI; o.rotation.z = -(0.5 - u * 1.3);
    }, 0, 0, 1.5);
    [[-6.4, -3.0, 0], [-8.2, 1.6, 0.5]].forEach(([x, z, ph], i) => {
      const tb = P.treb(), st = P.stone();
      s.prop(tb, (tau, t, o) => { const u = sst(1.0 + i * 0.1, 1.3 + i * 0.1, tau); o.position.x = lerp(-13, x, u); o.visible = o.position.x > -R + 1.6; const c = (t * 0.5 + ph) % 1, on = tau > 1.32 && tau < 3.0; o.userData.arm.rotation.z = on ? (c < 0.18 ? lerp(0.55, -0.9, c / 0.18) : lerp(-0.9, 0.55, sst(0.3, 0.9, c))) : 0.55; }, x, z, 1.0);
      s.prop(st, (tau, t, o) => { const c = (t * 0.5 + ph) % 1, on = tau > 1.32 && tau < 3.0; o.visible = on && c > 0.12 && c < 0.6; const tg = TW[tau < 1.9 ? 0 : tau < 2.45 ? 1 : 2]; arc(o, clamp((c - 0.12) / 0.48, 0, 1), [x + 2.6, 4.6, z], [tg[0], 3.6, tg[1]], 4.5); });
    });
    s.prop(P.trench(6.8), (tau, t, o) => { const u = sst(3.0, 3.55, tau); o.visible = u > 0.01; o.scale.set(1, 1, Math.max(0.01, u)); }, -2.4, -0.4);
    [[-3.9, 1.4], [-3.8, 4.6]].forEach(([x, z], i) => s.actor(sol('cao', 'pick', i), E, [[0, x, z, 50, 'dig', { vis: false }], [2.98, x, z, 50, 'dig']]));
    for (let i = 0; i < 6; i++) s.prop(P.dirt(), (tau, t, o) => { const u = sst(3.05 + i * 0.07, 3.15 + i * 0.07, tau); o.visible = u > 0.01; o.scale.setScalar(Math.max(0.01, u)); }, 7.6 - i * 1.3, 5.3 - i * 0.12);
    s.actor(makeFigure('yujin'), M, [[0, -6, -1.2, 62, 'walk', { vis: false }], [2.92, -6, -1.2, 62, 'walk'], [3.08, 0.9, -0.9, 62, 'fight']]);
    [[3.3, -1.5], [3.6, 0.4]].forEach(([x, z], i) => s.actor(sol('yuan', 'pike', i), E, [[0, 13, z, -62, 'run', { vis: false }], [2.95, 13, z, -62, 'run'], [3.12, x, z, -62, 'fight'], [3.7 + i * 0.1, x, z, -62, 'fight', { fall: 0 }], [3.8 + i * 0.1, x + 0.8, z, -62, 'idle', { fall: 1 }]]));
  },
  xuyou(s) {
    s.prop(P.tent(), null, -6.2, -3.2); const lp = s.prop(P.lamp(), (tau, t, o) => o.userData.f.userData.upd(t, 1), 0, -1.6, 1.3);
    s.prop(P.mat(), (tau, t, o) => { o.visible = tau > 0.98; }, -2.3, 0.9, 1.25); s.prop(P.mat(), (tau, t, o) => { o.visible = tau > 0.98; }, 2.3, 0.9, 1.25);
    s.actor(makeFigure('xuyou'), M, [[0, 13, 1.2, -60, 'walk'], [0.34, 2.9, 1.2, -40, 'bow'], [0.62, 2.9, 1.2, -40, 'talk'], [0.99, 2.9, 1.2, -45, 'walk'], [1.08, 2.3, 0.9, -40, 'sitpoint']]);
    s.actor(makeFigure('caocao_bare'), M, [[0, -5.2, -1.4, 50, 'idle', { vis: false }], [0.2, -5.2, -1.2, 55, 'run'], [0.46, -0.5, 1.2, 40, 'laugh'], [0.99, -0.5, 1.2, 45, 'walk'], [1.08, -2.3, 0.9, 40, 'sitnod']]);
    s.actor(sol('cao', 'pike', 0), E, [[0, -9, 0.6, 30, 'idle']]); s.actor(sol('cao', 'shield', 1), E, [[0, 5.6, -5, -20, 'idle']]);
  },
  wuchao(s) {
    const GR = [[4.6, -5.0], [7.6, -3.4], [8.9, -0.4], [6.2, -1.6], [8.0, 2.4]];
    GR.forEach(([x, z], i) => s.prop(P.granary(), (tau, t, o) => { const k = sst(2.0 + i * 0.15, 2.22 + i * 0.15, tau); o.userData.f.userData.upd(t + i, k * (1.0 + 0.15 * Math.sin(t * 3 + i))); }, x, z, 1.0));
    s.prop(P.palisade(11), null, 2.9, -6.2); s.prop(P.palisade(9), null, 2.9, 2.2);
    s.actor(makeFigure('chunyu'), M, [[0, 6.2, 0.4, -55, 'walk'], [0.28, 1.4, 0.7, -60, 'guard'], [0.5, 1.4, 0.7, -60, 'fight'], [0.78, 1.4, 0.7, -60, 'walk'], [0.96, 4.9, 0.4, -60, 'guard'], [1.2, 4.9, 0.4, -60, 'fight'], [2.5, 4.9, 0.4, -60, 'fight', { fall: 0 }], [2.64, 5.3, 0.8, -30, 'idle', { fall: 1 }]]);
    [[0.6, -2.4], [1.0, 3.2], [2.2, -4.2], [2.4, 4.6]].forEach(([x, z], i) => s.actor(sol('yuan', i % 2 ? 'shield' : 'pike', i % 2), E, [[0, x + 5, z * 0.6, -60, 'walk'], [0.3, x, z, -60, 'guard'], [0.52, x, z, -60, 'fight'], [0.8, x, z, -60, 'walk'], [0.97, x + 3.4, z * 0.75, -60, 'fight'], [2.3 + i * 0.08, x + 3.4, z * 0.75, -60, 'fight', { fall: 0 }], [2.42 + i * 0.08, x + 3.8, z * 0.75, -40, 'idle', { fall: 1 }]]));
    s.actor(makeFigure('caocao'), M, [[0, -14, 1.6, 55, 'walk'], [0.12, -14, 1.6, 55, 'walk'], [0.4, -5.4, 2.0, 55, 'point'], [0.8, -5.4, 2.0, 55, 'walk'], [0.98, -3.2, 2.2, 55, 'point'], [2.7, -3.2, 2.2, 40, 'idle']]);
    [[-2.2, -2.2], [-1.6, 0.6], [-2.4, 4.4], [-4.4, -4.2], [-0.8, -4.6]].forEach(([x, z], i) => s.actor(sol('cao', i % 2 ? 'shield' : 'pike', i % 2), E, [[0, -14, z, 60, 'run'], [0.22 + i * 0.02, -14, z, 60, 'run'], [0.5, x, z, 62, 'fight'], [0.8, x, z, 62, 'run'], [0.98, x + 3.2, z * 0.8, 62, 'fight'], [2.72, x + 3.2, z * 0.8, 40, 'cheer']]));
    [[-8.2, -4.6], [-9.2, -1.8], [-6.2, -6.2]].forEach(([x, z], i) => s.actor(sol('yuan', 'pike', i % 2, [0x6a5a50, 0x9a7a5a, 0x4a4038][i]), E, [[0, -15, z, 62, 'run', { vis: false }], [1.05 + i * 0.06, -15, z, 62, 'run'], [1.55 + i * 0.06, x, z, 62, 'idle'], [2.3, x, z, 62, 'idle'], [2.4, x, z, -62, 'run'], [2.75, -15, z, -62, 'run']]));
  },
  surrender(s) {
    s.prop(P.canopy(SIDE.cao), null, -5.6, -1.8);
    s.actor(makeFigure('caohong'), M, [[0, -3.9, 0.3, 48, 'idle'], [0.56, -3.9, 0.3, 48, 'laugh']]); // 史书：张郃、高览攻曹洪守的大营，闻乌巢破而来降，曹操此时尚在乌巢
    s.actor(sol('cao', 'pike', 0), E, [[0, -7.6, 1.2, 35, 'idle']]); s.actor(sol('cao', 'flag', 1), E, [[0, -7.4, -3.4, 30, 'idle']]);
    s.actor(makeFigure('zhanghe', { wp: null }), M, [[0, 13, -0.4, -60, 'walk'], [0.36, 0.2, -0.3, -42, 'kneel']]);
    s.actor(makeFigure('gaolan', { wp: null }), M, [[0, 14.5, 2.2, -60, 'walk'], [0.42, 2.0, 2.6, -42, 'kneel']]);
    // 降兵先行礼，随后改旗易帜：黄衣黄旗换成曹军红衣红旗
    const SW = 0.8;
    [[5.2, -3.4], [6.4, -0.8], [5.6, 4.6], [8.4, 1.4], [8.2, -2.4], [7.2, 3.0]].forEach(([x, z], i) => {
      const k = i === 5 ? 'flag' : 'none', t1 = 0.42 + i * 0.03;
      s.actor(sol('yuan', k, i % 2), E, [[0, x + 12, z, -60, 'walk'], [t1, x, z, -60, 'bow'], [SW + i * 0.02, x, z, -60, 'bow', { vis: false }]]);
      s.actor(sol('cao', k, i % 2), E, [[0, x, z, -60, 'idle', { vis: false }], [SW + i * 0.02, x, z, -60, i === 5 ? 'cheer' : 'idle']]);
    });
  },
  jushou(s) {
    // 沮授临河叹气：大军在身后一船船渡河，他背过身来，摇头称病离开
    s.prop(P.river(), (tau, t, o) => { o.position.z = -5.6; }, 0, -5.6);
    for (let i = 0; i < 2; i++) s.prop(P.boat(), (tau, t, o) => { const u = ((tau * 0.9 + i * 0.5) % 1); o.position.set(lerp(-6.5, 6.5, u), 0, -5.6 + (i ? 0.9 : -0.8)); o.visible = u > 0.04 && u < 0.96; o.rotation.y = 0; }, 0, -5.6);
    [[-6.6, -2.4], [-4.6, -2.8], [-2.6, -2.2], [5.2, -2.6], [7.0, -2.2]].forEach(([x, z], i) => s.actor(sol('yuan', i === 2 ? 'flag' : 'pike', i % 2), E, [[0, x - 9, z, 62, 'walk'], [1.0, x + 6, z - 0.4, 62, 'walk']]));
    s.prop(P.canopy(SIDE.yuan), (tau, t, o) => { o.position.x = lerp(-11, 4, sst(0.0, 1.0, tau)); o.visible = Math.abs(o.position.x) < R - 1; }, -11, -3.4, 0.8);
    s.actor(makeFigure('jushou'), M, [[0, -1.2, 1.4, 85, 'idle'], [0.28, -1.2, 1.4, 80, 'sigh'], [0.52, -1.2, 1.4, 20, 'sigh'], [0.74, -1.2, 1.4, 30, 'talk'], [0.86, -1.2, 1.4, 60, 'walk'], [1.0, 3.6, 3.0, 70, 'walk']]);
    s.actor(sol('yuan', 'none', 0), E, [[0, 2.8, 2.4, -40, 'idle'], [0.86, 2.8, 2.4, -60, 'bow']]);
  },
  yuantan(s) {
    // 袁绍对长子袁谭面授：他去烧粮，我去端他的大营；轻骑北去，张郃、高览率重兵南攻
    s.prop(P.tent(), null, 4.6, -4.0); s.prop(P.mat(), null, 2.6, -0.4, 1.5); s.prop(P.canopy(SIDE.yuan), null, 5.8, -0.6);
    s.actor(makeFigure('yuanshao'), M, [[0, 2.6, -0.4, -30, 'sit'], [0.12, 2.6, -0.4, -30, 'sitpoint'], [0.5, 2.6, -0.4, -55, 'sitwave'], [0.8, 2.6, -0.4, -30, 'sit']]);
    s.actor(makeFigure('yuantan'), M, [[0, -1.0, 0.6, 40, 'bow'], [0.18, -1.0, 0.6, 40, 'idle'], [0.42, -1.0, 0.6, 40, 'bow']]);
    s.actor(makeFigure('zhanghe'), M * 0.9, [[0, -4.6, -2.4, 50, 'idle'], [0.5, -4.6, -2.4, 50, 'bow'], [0.66, -4.6, -2.4, 70, 'walk'], [1.0, -13, 3.0, 110, 'walk']]);
    s.actor(makeFigure('gaolan'), M * 0.9, [[0, -6.2, 0.4, 50, 'idle'], [0.52, -6.2, 0.4, 50, 'bow'], [0.7, -6.2, 0.4, 80, 'walk'], [1.0, -13.5, 4.6, 110, 'walk']]);
    [[-7.8, -3.4], [-8.4, 2.6], [-6.8, 4.6]].forEach(([x, z], i) => s.actor(sol('yuan', i ? 'shield' : 'flag', i % 2), E, [[0, x, z, 50, 'idle'], [0.7 + i * 0.03, x, z, 90, 'walk'], [1.0, x - 7, z + 3, 110, 'walk']]));
    [[7.4, 3.0], [8.6, 1.2]].forEach(([x, z], i) => s.actor(sol('yuan', 'pike', i, 0x6a5a50), E, [[0, x, z, -20, 'idle', { vis: false }], [0.62, x, z, -20, 'idle'], [0.7, x, z, -160, 'run'], [0.95, x + 2, z - 9, -170, 'run']]));
  },
  burn(s) {
    s.prop(P.scrolls(), null, -6.2, 2.0, 1.1);
    s.prop(P.brazier(), (tau, t, o) => o.userData.f.userData.upd(t, 1.15 + 0.35 * Math.max(0, Math.sin(t * 2.5 * Math.PI - 1))), 2.6, 0.9, 1.5);
    s.actor(makeFigure('caocao'), M, [[0, -2.4, 0.6, 42, 'throw']]);
    s.actor(sol('cao', 'none', 0), E, [[0, -7.8, -1.6, 40, 'idle']]); s.actor(sol('cao', 'pike', 1), E, [[0, 7.2, -2.0, -30, 'idle']]);
    for (let i = 0; i < 2; i++) s.prop(P.scroll(), (tau, t, o) => { const c = (t * 1.25) % 1; const u = clamp((c - 0.58) / 0.42, 0, 1); o.visible = i === 0 && c > 0.58; arc(o, u, [-1.4, 4.4, 1.2], [2.6, 2.4, 0.9], 1.6); o.rotation.z = u * 5; });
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
