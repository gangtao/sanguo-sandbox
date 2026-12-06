// 名场面戏台：圆形小台，放大的 Q 版人物按字幕节拍演出
import * as THREE from 'three';
import { S, lerp, clamp, sst, hash, SIDE } from './data.js';
import { B, mk, MAT, OUT_MID, OUT_THIN, makeFigure, makeSoldier, pose, poseHorse, makeHorse, INK, GOLD, WOOD, STEEL, WHITE } from './chibi.js';
import { groundY } from './terrain.js';
import { makeFlame, makeBoat } from './troops.js';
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
  // 水面／岸：圆台上满足 pred(x,z) 的那一块铺成别的颜色
  patch(color, pred, y = 0.03) {
    const sh = new THREE.Shape(), r = R * 0.93; let first = true;
    // 从不满足条件的角度起步，保证取到的是一段连续的弧
    let a0 = 0; for (let i = 0; i < 360; i++) { const a = i * Math.PI / 180; if (!pred(r * Math.cos(a), r * Math.sin(a))) { a0 = a; break; } }
    for (let i = 0; i <= 360; i++) { const a = a0 + i * Math.PI / 180, x = r * Math.cos(a), z = r * Math.sin(a); if (!pred(x, z)) continue; first ? sh.moveTo(x, -z) : sh.lineTo(x, -z); first = false; }
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })); m.position.y = y; this.g.add(m); return m;
  }
  water(pred = () => true) { this.patch(0xb4d6dc, pred, 0.05); }
  // keys: [τ, x, z, yaw°, pose, {fall, vis, y, un, hp, hx}]；opt.on：站在哪个道具上（跟着它动）
  actor(o, sc, keys, opt) { o.fig.scale.setScalar(sc); o.tilt = 0.3; this.g.add(o.fig); const a = { o, sc, keys, ph: this.actors.length * 1.3, on: opt && opt.on, dy: opt && opt.dy || 0 }; this.actors.push(a); return a; }
  prop(obj, upd, x = 0, z = 0, s = 1) { obj.position.set(x, 0, z); obj.scale.setScalar(s); this.g.add(obj); if (upd) this.props.push({ obj, upd }); return obj; }
  update(t) {
    const v = this.vg; let tau = 0;
    v.beats.forEach((b, k) => { if (t >= b.t0) tau = k + clamp((t - b.t0) / b.d, 0, 1); });
    const sc = sst(v.t0, v.t0 + 1.0, t) * (1 - sst(v.t1 - 0.7, v.t1, t));
    this.g.scale.setScalar(Math.max(0.001, sc));
    this.g.rotation.y = C.cur.h || 0; // 镜头转了，整座戏台跟着转，人物仍朝镜头；背景地图换角度
    for (const p of this.props) p.upd(tau, t, p.obj);
    for (const a of this.actors) {
      const K = a.keys; let i = 0; while (i < K.length - 1 && K[i + 1][0] <= tau) i++;
      const k0 = K[i], k1 = K[Math.min(i + 1, K.length - 1)], u0 = k1 === k0 ? 0 : clamp((tau - k0[0]) / (k1[0] - k0[0]), 0, 1), u = u0 * u0 * (3 - 2 * u0);
      const e0 = k0[5] || {}, e1 = k1[5] || {}, o = a.o;
      let x = lerp(k0[1], k1[1], u), z = lerp(k0[2], k1[2], u), y = lerp(e0.y || 0, e1.y || 0, u); const yaw = lerp(k0[3], k1[3], Math.min(1, u * 3.5));
      if (a.on) { x += a.on.position.x; z += a.on.position.z; y += a.on.position.y + a.dy; }
      o.fig.position.set(x, y, z); o.fig.rotation.y = yaw * Math.PI / 180;
      o.fall = lerp(e0.fall || 0, e1.fall || 0, u);
      o.fig.visible = e0.vis !== false && Math.hypot(x, z) < R + 0.3 && (!a.on || a.on.visible);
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
  bridge(broken) {
    const b = new B();
    for (const x of [-2.1, 2.1]) for (const z of [-0.9, 0.9]) b.cyl(WOOD, 0.14, 0.16, 1.3, x, 0.35, z, null, 6);
    if (!broken) { b.box(0xa98a62, 5.0, 0.16, 2.0, 0, 0.72, 0); for (let i = -5; i <= 5; i++) b.box(0x8a6a48, 0.06, 0.18, 2.02, i * 0.45, 0.73, 0); for (const z of [-0.95, 0.95]) b.box(WOOD, 5.0, 0.08, 0.08, 0, 1.25, z); for (const x of [-2.4, -0.8, 0.8, 2.4]) for (const z of [-0.95, 0.95]) b.cyl(WOOD, 0.05, 0.05, 0.55, x, 1.0, z, null, 6); }
    else { b.box(0xa98a62, 1.1, 0.16, 2.0, -2.0, 0.72, 0, [0, 0, -0.25]).box(0xa98a62, 1.0, 0.16, 2.0, 2.05, 0.72, 0, [0, 0, 0.2]).box(0xa98a62, 1.3, 0.14, 0.5, -0.3, 0.12, 0.5, [0, 0.5, 0.1]).box(0xa98a62, 1.1, 0.14, 0.5, 0.5, 0.1, -0.5, [0, -0.7, 0]); }
    return mk(b.geo(), OUT_THIN);
  },
  table() {
    const g = new THREE.Group();
    for (const sg of [-1, 1]) { const b = new B(); b.box(0x7a3a2a, 1.2, 0.14, 1.1, sg * 0.6, 0.9, 0).box(0x5a2a20, 0.14, 0.9, 0.14, sg * 1.05, 0.45, 0.42).box(0x5a2a20, 0.14, 0.9, 0.14, sg * 1.05, 0.45, -0.42).cyl(0xd9c79a, 0.1, 0.1, 0.6, sg * 0.6, 1.07, 0.1, [1.57, 0, 0.4 * sg], 8); const m = mk(b.geo(), OUT_THIN); g.add(m); (g.userData.h ||= []).push(m); }
    return g;
  },
  eave() { const b = new B(); for (const x of [-1.6, 1.6]) b.cyl(0xa8402e, 0.2, 0.22, 5.2, x, 2.6, 0, null, 8).box(0x6a6a66, 0.6, 0.2, 0.6, x, 0.1, 0); b.box(0x7a3a2a, 4.4, 0.3, 0.5, 0, 5.3, 0).box(0x5c8f8a, 5.2, 0.16, 1.9, 0, 5.75, 0.2, [0.32, 0, 0]).box(0x4f7f7a, 5.3, 0.14, 0.2, 0, 5.5, 1.1); return mk(b.geo(), OUT_THIN); },
  reeds(n = 5) { const g = new THREE.Group(), b = new B(); for (let i = 0; i < n; i++) { const x = (hash(i * 3.1) - 0.5) * 1.2, z = (hash(i * 1.7) - 0.5) * 0.8, h = 1.3 + hash(i) * 0.9; b.cyl(0x8fa870, 0.035, 0.05, h, x, h / 2, z, [0, 0, (hash(i + 5) - 0.5) * 0.3], 5).sph(0xd9c79a, 0.1, x, h + 0.1, z, 0.8, 2.2, 0.8); } g.add(mk(b.geo(), OUT_THIN)); return g; },
  mud(r) { const b = new B(); b.cyl(0x8f7c62, r, r, 0.03, 0, 0.03, 0, null, 18).cyl(0x7a6850, r * 0.55, r * 0.55, 0.03, r * 0.2, 0.045, r * 0.1, null, 14); return new THREE.Mesh(b.geo(), MAT); },
  straw() { const b = new B(); b.cyl(0xd9c060, 0.42, 0.42, 1.3, 0, 0.2, 0, [1.57, 0, 0], 8).cyl(0x8a6a48, 0.44, 0.44, 0.1, 0, 0.2, 0, [1.57, 0, 0], 8); return mk(b.geo(), OUT_THIN); },
  wall(len = 8) {
    const b = new B(), c = 0xe2d8c0, d = 0xcbbf9f;
    b.box(c, len, 3.2, 1.6, 0, 1.6, 0); for (let i = 0; i < len / 0.9; i++) b.box(c, 0.5, 0.45, 0.3, -len / 2 + 0.45 + i * 0.9, 3.4, 0.65);
    b.box(0x4a3a30, 2.0, 2.3, 0.2, 0, 1.15, 0.75).box(d, 2.6, 0.3, 0.3, 0, 2.45, 0.78);
    b.box(0xa8402e, 2.6, 1.0, 1.2, 0, 4.1, -0.1).box(0x5c8f8a, 3.4, 0.18, 2.0, 0, 4.7, -0.1).cone(0x5c8f8a, 1.9, 0.7, 0, 5.1, -0.1, [0, Math.PI / 4, 0], 0.55);
    return mk(b.geo(), OUT_MID);
  },
  bed() { const b = new B(); b.box(0x8a6a48, 3.0, 0.3, 1.6, 0, 0.45, 0).box(0xe9dfc4, 2.8, 0.12, 1.4, 0, 0.66, 0); for (const x of [-1.35, 1.35]) for (const z of [-0.7, 0.7]) b.cyl(0x6a5240, 0.09, 0.09, 0.45, x, 0.22, z, null, 6); b.box(0x8a6a48, 0.12, 1.5, 1.7, -1.5, 1.0, 0).box(0x8a6a48, 3.0, 1.5, 0.12, 0, 1.0, -0.8); return mk(b.geo(), OUT_THIN); },
  chain(len) { const b = new B(); for (let i = 0; i < len / 0.4; i++) b.box(0x4a4844, 0.16, 0.12, 0.3, 0, 0, -len / 2 + i * 0.4 + 0.2, [0, 0, i % 2 ? 0.6 : -0.6]); return new THREE.Mesh(b.geo(), MAT); },
  cloth(c) { const b = new B(); b.box(c, 1.1, 0.12, 0.8, 0, 0, 0).box(c, 0.9, 0.1, 0.6, 0, 0.11, 0); return mk(b.geo(), OUT_THIN); },
  smoke() { const g = new THREE.Group(); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshLambertMaterial({ color: 0x6f6a66 })); g.add(m); } g.userData.upd = (t, k, ph = 0) => g.children.forEach((m, i) => { const u = (t * 0.33 + i / 4 + ph) % 1; m.position.set(-u * 2.6 + Math.sin(i * 2 + u * 3) * 0.3, 1 + u * 5.5, -u * 1.2); m.scale.setScalar(Math.max(0.001, k * (0.35 + u * 0.9) * (1 - u * 0.5))); }); return g; },
  ripple() { const m = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 20, 1, 0.3, 2.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xf5fbfb, toneMapped: false })); return m; },
  arrow() { const b = new B(); b.cyl(INK, 0.03, 0.03, 1.1, 0, 0, 0, [0, 0, 1.57], 4).cone(INK, 0.07, 0.2, 0.6, 0, 0, [0, 0, -1.57]); return new THREE.Mesh(b.geo(), MAT); },
};
const sol = (side, kind, v, horse) => makeSoldier(side, kind, v, horse);
const STRIKE = new Set(['fight', 'strike', 'throw', 'ridefight']);
const fallZ = (obj, k, dir = -1) => { obj.rotation.z = dir * k * 1.45; };
const arc = (obj, u, a, b, h) => { obj.position.set(lerp(a[0], b[0], u), lerp(a[1], b[1], u) + Math.sin(u * Math.PI) * h, lerp(a[2], b[2], u)); };

// 台上的大船：船头朝 +x；deck 是甲板高度（未乘台上缩放）
function ship(s, side, kind, x, z, sc, upd, yaw = 0) {
  const g = makeBoat(side, kind); g.rotation.y = yaw; g.userData.sc = sc;
  s.prop(g, (tau, t, o) => { if (upd) upd(tau, t, o); o.position.y = 0.12 + 0.07 * Math.sin(t * 1.6 + x) + (o.userData.sink || 0); o.rotation.z = 0.02 * Math.sin(t * 1.9 + z); }, x, z, sc);
  return g;
}
const DECK = 0.5;
const ripples = (s, list) => list.forEach(([x, z], i) => s.prop(P.ripple(), (tau, t, o) => { const u = (t * 0.25 + i * 0.37) % 1; o.position.x = x + u * 1.2; o.scale.setScalar(0.8 + u * 0.8); o.material.opacity = 1; o.visible = u < 0.85; o.position.y = 0.06; }, x, z));
const civ = (v, k = 'none') => makeSoldier('jing', k, v);

// ───── 八段戏 ─────
const BUILD = {
  // 一、长坂：曹骑冲散人群，刘备数十骑走；赵云抱弱子护甘夫人；张飞据水断桥
  changban(s) {
    s.water((x, z) => x > 2.3 && x < 5.1);
    ripples(s, [[3.2, -6], [3.6, 4.5], [3.9, -2.5]]);
    const BX = 3.7, br = s.prop(P.bridge(false), (tau, t, o) => { o.visible = tau < 2.16; }, BX, 0.6, 1.25), br2 = s.prop(P.bridge(true), (tau, t, o) => { o.visible = tau >= 2.16; }, BX, 0.6, 1.25);
    s.prop(P.puff(), (tau, t, o) => { const k = sst(2.16, 2.3, tau) * (1 - sst(2.35, 2.6, tau)); o.visible = k > 0.02; o.scale.setScalar(1.6 * k + 0.01); o.position.y = 0.6; }, BX, 1.4);
    [[-4.6, 2.6, 0.2], [-1.6, -3.2, -0.3]].forEach(([x, z, r]) => { const w = s.prop(P.wagon(), null, x, z, 0.9); w.rotation.y = r; });
    // 刘备、诸葛亮先过桥走
    s.actor(makeFigure('liubei_h'), M, [[0, -2.6, 0.8, 55, 'idle'], [0.22, -2.6, 0.8, 62, 'run'], [0.5, BX, 0.6, 62, 'run', { y: 0.95 }], [0.7, 14, 1.0, 62, 'run']]);
    s.actor(makeFigure('zhugeliang_h'), M * 0.9, [[0, -5.6, -1.2, 55, 'idle'], [0.3, -5.6, -1.2, 62, 'run'], [0.6, BX, 0.6, 62, 'run', { y: 0.95 }], [0.82, 14, 0.2, 62, 'run']]);
    // 百姓
    [[-6.4, 3.6], [-2.4, 4.6], [0.4, 2.9], [-7.6, -0.4], [-3.6, -1.0], [0.2, -4.4]].forEach(([x, z], i) => s.actor(i % 3 === 1 ? makeFigure('lady') : civ(i % 2), E, [[0, x, z, 40, 'walk'], [0.16, x + 0.8, z, 40, 'idle'], [0.3 + i * 0.03, x + 0.8, z, -50, 'crouch'], [1.0 + i * 0.04, x + 0.8, z, 60, 'run'], [1.5 + i * 0.05, i % 2 ? -14 : x - 2, i % 2 ? z * 1.4 : 14, 60, 'run']]));
    // 曹军骑兵
    [[-3.6, -2.4, 0.7], [-5.6, 1.4, -0.4], [-1.4, 3.4, -2.2], [-7.2, -3.4, -4.2], [-0.6, -1.0, 1.6]].forEach(([x, z, z2], i) => s.actor(sol('cao', i % 2 ? 'sabre' : 'pike', i % 2, [0x6a5a50, 0x8a6a50, 0x4a4038][i % 3]), E * 1.05, [[0, -15, z, 62, 'run'], [0.12 + i * 0.03, -15, z, 62, 'run'], [0.42 + i * 0.03, x, z, 62, 'fight'], [0.95, x, z, 62, 'idle'], [1.25, x, z, 50, 'fight'], [1.6, x, z, 62, 'idle'], [2.2 + i * 0.03, x, z, 62, 'run'], [2.42 + i * 0.03, 0.3 - (i % 2) * 1.5, z2, 62, 'idle'], [2.62, 0.3 - (i % 2) * 1.5, z2, 62, 'idle'], [2.82, -1.6 - (i % 2) * 1.5, z2, 62, 'idle']]));
    // 赵云抱弱子，护着甘夫人过桥
    const zy = makeFigure('zhaoyun'); zy.armL.add(mk(new B().sph(0xc8402e, 0.2, 0.08, -0.28, 0.2, 1, 1.25, 1).sph(0xf6d9bd, 0.13, 0.08, -0.06, 0.24).geo()));
    s.actor(zy, M, [[0, -15, 1.6, 62, 'run', { vis: false }], [1.0, -15, 1.6, 62, 'run'], [1.3, -4.4, 1.2, 62, 'fight'], [1.52, -1.0, 0.9, 62, 'run'], [1.75, BX, 0.6, 62, 'run', { y: 0.95 }], [1.95, 14, 0.6, 62, 'run']]);
    s.actor(makeFigure('lady', { robe: 0xb87a9a }), M * 0.82, [[0, -15, 2.6, 62, 'run', { vis: false }], [1.08, -15, 2.6, 62, 'run'], [1.5, -0.6, 2.0, 62, 'run'], [1.72, BX - 0.6, 0.9, 62, 'run', { y: 0.95 }], [1.9, 14, 1.6, 62, 'run']]);
    // 张飞断后：先立在桥东，放过自己人，拆桥，横矛大喝
    s.actor(makeFigure('zhangfei'), M * 1.06, [[0, -0.8, -1.4, 50, 'idle'], [0.3, -0.8, -1.4, 62, 'run'], [0.62, BX, 0.6, 62, 'run', { y: 0.95 }], [0.82, 7.4, 0.6, -60, 'guard'], [2.3, 7.4, 0.6, -62, 'guard'], [2.42, 7.0, 0.6, -62, 'fight'], [2.75, 7.0, 0.6, -62, 'guard']]);
    [[9.0, -2.4], [9.6, 2.8], [8.2, 4.6]].forEach(([x, z], i) => s.actor(sol('liu', 'pike', i % 2, [0x7a6250, 0x5a4a40, 0x9a7a5a][i]), E, [[0, x, z, -60, 'idle', { vis: false }], [0.85, 14, z, -60, 'run'], [1.0, x, z, -60, 'idle'], [2.0, x, z, -60, 'idle'], [2.08, x - 2.6, z * 0.4, -60, 'dig'], [2.2, x, z, -60, 'guard']]));
  },
  // 二、柴桑定计：诸葛亮说孙权；曹操来书，群臣劝迎；鲁肃宇下进言；周瑜请兵；拔刀斫案
  chaisang(s) {
    s.prop(P.screen(), null, 2.6, -4.6, 1.15); s.prop(P.mat(0xc9a878), null, 2.6, -1.4, 1.7);
    const ev = s.prop(P.eave(), null, 6.6, 3.4, 0.86); ev.rotation.y = -0.5;
    const tb = s.prop(P.table(), (tau, t, o) => { const k = sst(5.42, 5.52, tau); o.userData.h[0].rotation.z = k * 0.5; o.userData.h[0].position.set(-k * 0.5, -k * 0.25, 0); o.userData.h[1].rotation.z = -k * 0.5; o.userData.h[1].position.set(k * 0.5, -k * 0.25, 0); }, 1.4, 0.9, 1.5);
    s.prop(P.puff(), (tau, t, o) => { const k = sst(5.42, 5.52, tau) * (1 - sst(5.6, 5.8, tau)); o.visible = k > 0.02; o.scale.setScalar(1.5 * k + 0.01); o.position.y = 1.2; }, 1.4, 1.6);
    const SQ = [2.6, -1.4];
    // 孙权：坐、勃然而起、看信、到檐下、回座、拔刀斫案
    s.actor(makeFigure('sunquan'), M, [[0, ...SQ, -30, 'sit'], [0.5, ...SQ, -30, 'sitpoint'], [0.86, ...SQ, -30, 'sit'], [1.0, ...SQ, -30, 'sit'], [1.1, SQ[0] - 3.5, SQ[1] + 0.8, -40, 'wave'], [1.4, SQ[0] - 3.5, SQ[1] + 0.8, -40, 'idle'], [1.8, SQ[0] - 3.5, SQ[1] + 0.8, -40, 'talk'], [1.92, SQ[0] - 3.5, SQ[1] + 0.8, 30, 'walk'], [2.0, ...SQ, -20, 'sit'], [2.4, ...SQ, -20, 'sitnod'], [2.98, ...SQ, 10, 'idle'], [3.0, ...SQ, 40, 'walk'], [3.2, 6.2, 4.6, -40, 'idle'], [3.72, 6.2, 4.6, -40, 'talk'], [3.94, 6.2, 4.6, -60, 'walk'], [4.12, ...SQ, -30, 'sit'], [4.86, ...SQ, -30, 'sitnod'], [4.98, ...SQ, -30, 'sit', { vis: false }]]);
    s.actor(makeFigure('sunquan', { wp: 'sabre', sword: 0 }), M, [[0, SQ[0] - 0.6, SQ[1] + 1.0, -30, 'idle', { vis: false }], [4.98, SQ[0] - 0.6, SQ[1] + 1.0, -30, 'guard'], [5.25, SQ[0] - 0.6, SQ[1] + 1.0, -30, 'strike'], [5.55, SQ[0] - 0.6, SQ[1] + 1.0, -30, 'point']]);
    // 诸葛亮
    s.actor(makeFigure('zhugeliang'), M, [[0, -12, 1.4, 55, 'walk'], [0.14, -3.6, 1.2, 50, 'bow'], [0.26, -3.6, 1.2, 50, 'talk'], [1.0, -3.6, 1.2, 50, 'idle'], [1.34, -3.6, 1.2, 50, 'talk'], [1.86, -3.6, 1.2, 50, 'bow'], [1.95, -3.6, 1.2, -60, 'walk'], [2.12, -13, 2.4, -60, 'walk']]);
    // 信使送来曹操的书信
    s.actor(makeFigure('envoy'), E * 1.2, [[0, -13, 0.4, 60, 'walk', { vis: false }], [2.0, -13, 0.4, 60, 'walk'], [2.16, -1.2, 0.6, 50, 'kneel'], [2.42, -1.2, 0.6, 50, 'kneel'], [2.5, -1.2, 0.6, -60, 'walk'], [2.66, -13, 1.4, -60, 'walk']]);
    s.prop(P.scroll(), (tau, t, o) => { o.visible = tau > 2.2 && tau < 4.1; o.position.set(1.4, 1.75, 1.0); o.rotation.y = 0.4; });
    // 张昭等群臣
    [['zhangzhao', -4.4, -0.8, M * 0.95], ['advisor', -7.6, 1.4, M * 0.86], ['advisor', -6.4, -3.6, M * 0.86]].forEach(([k, x, z, sc], i) => s.actor(makeFigure(k, i === 2 ? { robe: 0x7a8a9a, beard: 'must' } : null), sc, [[0, -13, z, 55, 'walk', { vis: false }], [2.2 + i * 0.05, -13, z, 55, 'walk'], [2.42 + i * 0.05, x, z, 52, 'crouch'], [2.6, x, z, 52, i ? 'bow' : 'talk'], [3.0, x, z, 52, 'idle'], [4.3, x, z, 52, 'idle'], [5.4, x, z, 52, 'idle'], [5.47, x - 0.8, z, 52, 'crouch']]));
    // 鲁肃：独不言，追到檐下
    s.actor(makeFigure('lusu'), M, [[0, -13, 3.6, 55, 'walk', { vis: false }], [2.25, -13, 3.6, 55, 'walk'], [2.5, -1.8, 4.2, 40, 'idle'], [3.06, -1.8, 4.2, 60, 'walk'], [3.3, 3.4, 5.4, 55, 'bow'], [3.4, 3.4, 5.4, 55, 'talk'], [3.94, 3.4, 5.4, 55, 'idle'], [4.12, -5.6, 4.8, 40, 'idle'], [5.56, -5.6, 4.8, 40, 'bow']]);
    // 周瑜
    s.actor(makeFigure('zhouyu'), M, [[0, -13, 2.0, 60, 'walk', { vis: false }], [4.14, -13, 2.0, 60, 'walk'], [4.32, -1.8, 3.4, 50, 'bow'], [4.42, -1.8, 3.4, 50, 'talk'], [4.7, -1.8, 3.4, 50, 'point'], [4.88, -1.8, 3.4, 50, 'bow'], [5.0, -1.8, 3.4, 50, 'idle'], [5.56, -1.8, 3.4, 50, 'bow']]);
    s.actor(sol('sun', 'pike', 0), E, [[0, 8.2, -2.6, -30, 'idle']]); s.actor(sol('sun', 'pike', 1), E, [[0, -1.6, -6.4, 10, 'idle']]);
  },
  // 三、樊口：刘备乘单舸见周瑜
  fankou(s) {
    s.water(); ripples(s, [[-6, 4], [2, 6.5], [6, -5], [-3, -6.5], [7.5, 3]]);
    const big = ship(s, 'sun', 'war', 2.6, -0.6, 2.25, (tau, t, o) => { o.position.x = lerp(14, 2.6, sst(0, 0.2, tau)); }, Math.PI);
    ship(s, 'sun', 'war', 4.5, -6.4, 1.3, (tau, t, o) => { o.position.x = lerp(15, 4.5, sst(0.02, 0.24, tau)); }, Math.PI);
    const skiff = ship(s, 'liu', 'skiff', -4.6, 2.9, 1.9, (tau, t, o) => { o.position.x = lerp(-14, -4.4, sst(0.1, 0.36, tau)); });
    const dk = DECK * 2.25, on = { on: big, dy: dk };
    s.actor(makeFigure('zhouyu'), M, [[0, -1.4, 0.1, -50, 'idle'], [0.4, -1.4, 0.1, -55, 'bow'], [0.5, -1.4, 0.1, -55, 'idle'], [0.6, -1.4, 0.1, -55, 'talk'], [0.72, -1.4, 0.1, -55, 'idle'], [0.84, -1.4, 0.1, -55, 'point']], on);
    s.actor(makeFigure('chengpu'), M * 0.9, [[0, 2.3, 0.2, -40, 'idle']], on);
    s.actor(sol('sun', 'flag', 0), E, [[0, 4.3, -0.4, -30, 'idle']], on); s.actor(sol('sun', 'shield', 1), E, [[0, -3.6, -0.6, -40, 'guard']], on);
    const on2 = { on: skiff, dy: DECK * 1.9 * 0.82 };
    s.actor(makeFigure('liubei'), M, [[0, 0.5, 0, 55, 'idle'], [0.36, 0.5, 0, 55, 'bow'], [0.46, 0.5, 0, 55, 'talk'], [0.6, 0.5, 0, 55, 'idle'], [0.66, 0.5, 0, 55, 'talk'], [0.76, 0.5, 0, 55, 'idle'], [0.9, 0.5, 0, 55, 'bow']], on2);
    s.actor(sol('liu', 'oar', 1), E, [[0, -1.9, 0, 50, 'dig'], [0.36, -1.9, 0, 50, 'idle']], on2);
  },
  // 四、黄盖献计：指看江北连在一起的曹军船，备火船
  huanggai(s) {
    s.water((x, z) => z < -3.4); ripples(s, [[-3, -6.5], [6, -5], [0, -8.6]]);
    for (let i = 0; i < 4; i++) { const b = ship(s, 'cao', 'war', -7.4 + i * 3.1, -8.4 + Math.abs(i - 1.5) * 0.5, 0.78, null, 0); if (i) s.prop(P.chain(1.0), null, -7.4 + i * 3.1 - 1.55, -8.4 + Math.abs(i - 1.5) * 0.4 + 0.2, 0.8).rotation.y = 1.57; }
    s.prop(P.tent(), null, -7.2, -0.4, 0.82);
    s.actor(makeFigure('zhouyu'), M, [[0, -2.6, 1.4, 40, 'idle'], [0.5, -2.6, 1.4, 25, 'idle'], [0.84, -2.6, 1.4, 40, 'sitnod'], [1.0, -2.6, 1.4, 40, 'point'], [1.3, -4.6, 2.6, 40, 'idle']]);
    s.actor(makeFigure('huanggai'), M, [[0, 9, 2.4, -55, 'walk'], [0.14, 1.6, 1.6, -50, 'bow'], [0.24, 1.6, 1.6, -50, 'talk'], [0.48, 1.6, 1.6, -72, 'point'], [0.78, 1.6, 1.6, -50, 'talk'], [1.0, 1.6, 1.6, -50, 'idle'], [1.2, 4.2, 2.8, -30, 'point'], [1.85, 4.2, 2.8, -30, 'wave']]);
    // 火船：先是寻常战船，装草灌油后裹上帷幕、插牙旗，船尾拴走舸
    const fz = -4.9;
    [0.6, 6.4].forEach((x, i) => {
      ship(s, 'sun', 'war', x, fz, 1.3, (tau, t, o) => { o.visible = tau > 0.98 && tau < 1.62 + i * 0.1; });
      ship(s, 'sun', 'fire', x, fz, 1.3, (tau, t, o) => { o.visible = tau >= 1.62 + i * 0.1; });
      ship(s, 'sun', 'skiff', x + 4.0, fz - 0.4, 0.8, (tau, t, o) => { o.visible = tau > 1.8 + i * 0.05; });
    });
    s.prop(P.puff(), (tau, t, o) => { const k = sst(1.6, 1.68, tau) * (1 - sst(1.74, 1.86, tau)); o.visible = k > 0.02; o.scale.setScalar(2 * k + 0.01); o.position.y = 1.5; }, 0.6, fz + 0.6);
    for (let i = 0; i < 5; i++) s.prop(P.straw(), (tau, t, o) => { o.visible = tau > 0.98 && tau < 1.2 + i * 0.09; }, -1.6 + (i % 3) * 0.95, 4.6 + Math.floor(i / 3) * 0.9 - (i % 3) * 0.2, 0.9);
    [0, 1, 2, 3].forEach(i => s.actor(sol('sun', 'straw', i % 2), E, [[0, -1.2 + i * 0.6, 4.4, 60, 'idle', { vis: false }], [1.0 + i * 0.1, -1.2 + i * 0.6, 4.4, 40, 'walk'], [1.24 + i * 0.1, 0.4 + i * 1.9, -2.2, 0, 'grab'], [1.36 + i * 0.1, 0.4 + i * 1.9, -2.2, 0, 'grab'], [1.4 + i * 0.1, 0.4 + i * 1.9, -2.2, 180, 'walk'], [1.6 + i * 0.1, -1.2 + i * 0.6, 4.4, 40, 'idle'], [1.9, -1.2 + i * 0.6, 4.4, 40, 'cheer']]));
  },
  // 五、火烧乌林：诈降、同时发火、延烧岸上营落、周瑜雷鼓大进、韩当救黄盖
  fire(s) {
    s.water((x, z) => x > -5.2); ripples(s, [[2, 5], [7, -4], [-1, -7.5], [5.5, 7], [9, 1]]);
    // 北岸曹营
    const tents = [[-8.4, -2.6], [-7.6, 2.4], [-9.4, 0.2]].map(([x, z], i) => { s.prop(P.tent(), null, x, z, 0.55); const f = makeFlame(3, 0.6); s.prop(f, (tau, t, o) => o.userData.upd(t + i, sst(2.55 + i * 0.12, 2.8 + i * 0.12, tau) * 1.2), x, z, 1.2).position.y = 1.2; });
    const pal = s.prop(P.palisade(22), null, -5.9, -4.6, 0.9);
    // 曹军船：首尾相接
    const CX = -3.0, CZ = [-6.2, -2.4, 1.4, 5.2], cs = CZ.map((z, i) => {
      const b = ship(s, 'cao', 'war', CX + (i % 2) * 0.3, z, 1.25, (tau, t, o) => { o.userData.sink = -sst(3.3 + i * 0.12, 4.2, tau) * 0.5; o.rotation.x = sst(3.3 + i * 0.12, 4.2, tau) * 0.25 * (i % 2 ? 1 : -1); }, Math.PI / 2 - 0.12 + 0.24 * (i % 2));
      const f = makeFlame(4, 0.9); s.prop(f, (tau, t, o) => o.userData.upd(t + i * 0.7, sst(1.96 + i * 0.17, 2.2 + i * 0.17, tau) * 1.5), CX, z, 1.25).position.y = 1.0;
      const sm = P.smoke(); s.prop(sm, (tau, t, o) => o.userData.upd(t, sst(2.1 + i * 0.17, 2.5 + i * 0.17, tau), i * 0.23), CX, z, 1.2);
      if (i) s.prop(P.chain(1.5), null, CX + 0.15, z - 1.9, 1.0);
      return b;
    });
    // 曹军：出营立观、指言盖降；火起后奔逃，有人落水
    [[-6.6, -1.2], [-6.2, 3.6], [-7.6, 5.6], [-6.8, -5.6]].forEach(([x, z], i) => s.actor(sol('cao', i % 2 ? 'none' : 'pike', i % 2), E, [[0, x - 2.5, z, 60, 'walk'], [0.2 + i * 0.05, x, z, 62, 'point'], [1.5, x, z, 62, 'idle'], [2.05 + i * 0.08, x, z, -62, 'run'], [2.5 + i * 0.08, -14, z * 1.2, -62, 'run']]));
    [[0, 0.4], [1, -0.6], [2, 0.5], [3, -0.4]].forEach(([bi, dx], i) => s.actor(sol('cao', i % 2 ? 'pike' : 'none', i % 2), E, [[0, dx, 0, 62, 'idle'], [0.24 + i * 0.05, dx, 0, 62, 'point'], [1.55, dx, 0, 62, 'crouch'], [2.0 + i * 0.16, dx, 0, 62, 'cheer'], [2.14 + i * 0.16, dx + 2.2, 0.8, 62, 'run', { y: -0.2 }], [2.3 + i * 0.16, dx + 2.6, 1.0, 62, 'idle', { y: -1.6, fall: 1 }], [2.4 + i * 0.16, dx + 2.6, 1.0, 62, 'idle', { y: -3, vis: false }]], { on: cs[bi], dy: DECK * 1.25 }));
    // 火船三条，自右而来；船尾拴着走舸
    const FZ = [-4.2, 0.2, 4.2], rush = tau => lerp(lerp(15, 6.2, sst(0, 0.3, tau)), -0.9, sst(1.36, 1.9, tau) ** 1.6);
    const fs = FZ.map((z, i) => {
      const b = ship(s, 'sun', 'fire', 6, z, 1.35, (tau, t, o) => { o.position.x = rush(tau) + i * 0.7 - (i === 1 ? 0.8 : 0); o.userData.sink = -sst(3.4, 4.3, tau) * 0.45; }, Math.PI);
      const f = makeFlame(4, 0.8); s.prop(f, (tau, t, o) => { o.position.x = b.position.x; o.position.y = 1.5; o.userData.upd(t + i, sst(1.2 + i * 0.04, 1.4, tau) * 1.35); }, 6, z, 1.2);
      return b;
    });
    const sk = FZ.map((z, i) => ship(s, 'sun', 'skiff', 9, z + 0.5, 1.15, (tau, t, o) => { const x0 = lerp(15, 6.2, sst(0, 0.3, tau)) + i * 0.7 - (i === 1 ? 0.8 : 0) + 4.6; o.position.x = lerp(x0, 7.2 + i * 0.5, sst(1.36, 1.7, tau)); }, Math.PI));
    // 黄盖：立在船头喊降，点火后跳上走舸；中箭落水
    s.actor(makeFigure('huanggai'), M * 0.92, [[0, -0.6, 0, -60, 'idle'], [0.3, -0.6, 0, -60, 'wave'], [1.0, -0.6, 0, -60, 'point'], [1.3, -0.6, 0, -60, 'idle', { vis: false }]], { on: fs[1], dy: DECK * 1.35 + 0.55 });
    s.actor(makeFigure('huanggai'), M * 0.92, [[0, 0, 0, -60, 'idle', { vis: false }], [1.3, 0, 0, -60, 'point'], [3.0, 0, 0, -60, 'fight'], [3.5, 0, 0, -60, 'idle', { fall: 0 }], [3.62, -1.6, 1.6, -60, 'idle', { fall: 1, y: -1.4 }], [3.72, -1.6, 1.6, -60, 'idle', { fall: 1, y: -3, vis: false }]], { on: sk[1], dy: DECK * 1.15 * 0.82 });
    s.prop(P.arrow(), (tau, t, o) => { const u = clamp((tau - 3.4) / 0.1, 0, 1); o.visible = tau > 3.4 && tau < 3.52; arc(o, u, [-4, 2.4, 0], [sk[1].position.x, 2.6, sk[1].position.z], 1.5); o.rotation.y = Math.PI; }, 0, 0, 1.6);
    s.prop(P.puff(), (tau, t, o) => { const k = sst(3.6, 3.68, tau) * (1 - sst(3.72, 3.9, tau)); o.visible = k > 0.02; o.scale.setScalar(1.4 * k + 0.01); o.position.set(sk[1].position.x - 1.6, 0.3, sk[1].position.z + 1.6); });
    [0, 2].forEach(i => { s.actor(sol('sun', 'torch', i ? 1 : 0), E, [[0, 0.9, 0, -60, 'cheer'], [1.0, 0.9, 0, -60, 'idle'], [1.14, 0.9, 0, -60, 'grab'], [1.3, 0.9, 0, -60, 'grab', { vis: false }]], { on: fs[i], dy: DECK * 1.35 + 0.55 }); s.actor(sol('sun', 'none', i ? 0 : 1), E, [[0, 0, 0, -60, 'idle', { vis: false }], [1.3, 0, 0, -60, 'cheer'], [2.0, 0, 0, -60, 'idle']], { on: sk[i], dy: DECK * 1.15 * 0.82 }); });
    // 周瑜的战船：雷鼓大进
    const zs = ship(s, 'sun', 'war', 14, -1.6, 2.0, (tau, t, o) => { o.position.x = lerp(15, 4.6, sst(3.0, 3.4, tau)); o.visible = tau > 2.96; }, Math.PI), onz = { on: zs, dy: DECK * 2.0 };
    s.actor(makeFigure('zhouyu'), M, [[0, -1.6, 0.1, -60, 'point'], [3.5, -1.6, 0.1, -60, 'point'], [4.0, -1.6, 0.1, -60, 'idle']], onz);
    s.actor(sol('sun', 'none', 1), E * 1.1, [[0, 1.3, 0.3, -70, 'strike']], onz);
    const dr = P.drum(); s.prop(dr, (tau, t, o) => { o.position.set(zs.position.x + 2.6, zs.position.y + DECK * 2.0 - 0.3, zs.position.z - 0.2); o.visible = zs.visible; }, 0, 0, 0.62);
    s.actor(sol('sun', 'flag', 0), E, [[0, 3.6, -0.3, -40, 'cheer']], onz); s.actor(sol('sun', 'pike', 1), E, [[0, -3.4, -0.4, -60, 'cheer']], onz);
    // 韩当救黄盖：吴军小船捞起黄盖，置于床上；黄盖呼韩当，韩当垂涕为他换衣
    const rb = ship(s, 'sun', 'war', 3.2, 5.6, 1.9, (tau, t, o) => { o.position.x = lerp(15, 3.4, sst(3.86, 4.08, tau)); o.visible = tau > 3.84; }, Math.PI), onr = { on: rb, dy: DECK * 1.9 };
    s.prop(P.bed(), (tau, t, o) => { o.position.set(rb.position.x - 1.0, rb.position.y + DECK * 1.9 - 0.1, rb.position.z - 0.1); o.visible = rb.visible; }, 0, 0, 0.92);
    s.actor(makeFigure('huanggai_wet'), M * 0.9, [[0, -1.6, 0.9, 20, 'idle', { vis: false }], [4.1, -1.6, 0.9, 20, 'idle', { fall: 1, y: -1.2 }], [4.2, -1.0, 0.25, 20, 'idle', { fall: 1, y: 0.75 }], [4.42, -1.0, 0.25, 20, 'idle', { fall: 1, y: 0.75 }], [4.5, -1.0, 0.25, 30, 'wave', { fall: 0.42, y: 0.7 }], [4.7, -1.0, 0.25, 30, 'idle', { fall: 0.42, y: 0.7 }]], onr);
    s.actor(sol('sun', 'none', 0), E, [[0, -3.4, 0.6, 40, 'idle', { vis: false }], [4.06, -3.4, 0.6, 40, 'grab'], [4.24, -3.4, 0.6, 40, 'idle'], [4.3, -3.6, 0.2, -120, 'idle']], onr);
    s.actor(makeFigure('handang'), M * 0.9, [[0, 3.6, 0.3, -60, 'idle', { vis: false }], [4.1, 3.6, 0.3, -60, 'guard'], [4.52, 3.6, 0.3, -60, 'idle'], [4.6, 3.6, 0.3, -62, 'run'], [4.72, 1.5, 0.9, -62, 'kneel'], [4.9, 1.5, 0.9, -62, 'bow']], onr);
    s.prop(P.cloth(0x5a84c8), (tau, t, o) => { o.visible = tau > 4.84; o.position.set(rb.position.x + 0.2, rb.position.y + DECK * 1.9 + 1.5, rb.position.z + 0.9); }, 0, 0, 1.0);
  },
  // 六、华容道：羸兵负草填泥，骑乃得过；曹操出险而喜
  huarong(s) {
    [[1.5, 0.4, 5.4], [-2.4, -3.6, 2.4], [3.6, 4.6, 2.2], [-4.4, 3.4, 1.8], [6.4, -3.6, 2.0]].forEach(([x, z, r]) => s.prop(P.mud(r), null, x, z));
    [[-7.6, -4.4], [8.2, 4.4], [5.2, -6.2], [-2.6, 6.6], [9.0, -1.8], [-6.2, 6.0], [1.0, -7.6]].forEach(([x, z], i) => { const r = s.prop(P.reeds(6), (tau, t, o) => { o.rotation.z = 0.22 + 0.16 * Math.sin(t * 3.1 + i); }, x, z, 1.3); });
    // 草捆铺成一条路（自右向左退）
    const SX = [4.6, 3.2, 1.8, 0.4, -1.0];
    SX.forEach((x, i) => s.prop(P.straw(), (tau, t, o) => { o.visible = tau > 0.3 + i * 0.05; o.position.y = -0.12 * sst(0.62, 0.9, tau); }, x, 0.5 + (i % 2) * 0.5, 1.15).rotation.y = 0.3 * (i % 2 ? 1 : -1));
    SX.forEach((x, i) => { const dies = i % 2 === 0; s.actor(sol('cao', 'straw', i % 2), E, [[0, 14, 0.4 + i * 0.5, -62, 'walk'], [0.08 + i * 0.03, 14, 0.4 + i * 0.5, -62, 'walk'], [0.3 + i * 0.05, x + 0.9, 1.8 + (i % 2) * 0.7, -40, 'grab'], [0.52, x + 0.9, 1.8 + (i % 2) * 0.7, -40, 'grab'], ...(dies ? [[0.66 + i * 0.03, x + 0.9, 1.6, -40, 'crouch', { fall: 0 }], [0.76 + i * 0.03, x + 0.6, 1.5, -40, 'idle', { fall: 1, y: -0.25 }]] : [[0.6, x + 0.9, 2.6, -40, 'crouch'], [1.0, x + 0.9, 2.6, -62, 'walk'], [1.5, -14, 3.6, -62, 'walk']])]); });
    // 骑兵踏着草过泥
    [[0.58, -0.3, 0x6a5a50], [0.72, 1.3, 0x8a6a50]].forEach(([t0, z, hc], i) => s.actor(sol('cao', 'pike', i, hc), E * 1.05, [[0, 14, z, -62, 'run', { vis: false }], [t0, 14, z, -62, 'run'], [t0 + 0.3, -3.6 - i * 1.6, z + 0.6, -62, 'run'], [t0 + 0.42, -6.4 - i * 1.2, -2.0 + i * 5.2, 40, 'idle']]));
    s.actor(makeFigure('caocao_h'), M, [[0, 14, 0.6, -62, 'run'], [0.5, 14, 0.6, -62, 'run'], [0.68, 6.6, 0.6, -62, 'point'], [0.8, 6.6, 0.6, -62, 'run'], [0.98, -3.2, 0.9, -62, 'run'], [1.1, -4.6, 1.2, 30, 'idle'], [1.2, -4.6, 1.2, 30, 'laugh'], [1.55, -4.6, 1.2, 40, 'talk'], [1.78, -4.6, 1.2, 62, 'point']]);
    [['officer_cao', -7.8, 3.2], ['xuhuang', -1.6, 3.6]].forEach(([k, x, z], i) => s.actor(makeFigure(k, { horse: i ? 0x5a4a40 : 0x8a6a50 }), M * 0.86, [[0, 14, z, -62, 'run', { vis: false }], [0.84 + i * 0.05, 14, z, -62, 'run'], [1.12 + i * 0.05, x, z, i ? -50 : 50, 'idle'], [1.38, x, z, i ? -50 : 50, 'talk'], [1.55, x, z, i ? -50 : 50, 'idle']]));
  },
  // 七、曹仁救牛金（江陵城下）
  niujin(s) {
    const wl = s.prop(P.wall(9.5), null, -5.6, -4.6, 1.0); wl.rotation.y = 0.42;
    s.prop(P.trench(7), null, -1.4, -2.8, 1.0).rotation.y = 0.42;
    const GX = -5.0, GZ = -3.2;
    // 城上：曹仁、陈矫
    s.actor(makeFigure('caoren'), M * 0.8, [[0, -6.6, -4.6, 40, 'idle', { y: 3.25 }], [0.6, -6.6, -4.6, 40, 'point', { y: 3.25 }], [1.0, -6.6, -4.6, 40, 'wave', { y: 3.25 }], [1.1, -6.6, -4.6, 40, 'idle', { y: 3.25, vis: false }]]);
    s.actor(makeFigure('chenjiao'), M * 0.76, [[0, -4.0, -5.6, 40, 'idle', { y: 3.25 }], [0.62, -4.0, -5.6, 40, 'crouch', { y: 3.25 }], [1.02, -4.0, -5.6, 40, 'talk', { y: 3.25 }], [1.14, -4.0, -5.6, 40, 'idle', { y: 3.25 }], [1.86, -4.0, -5.6, 40, 'cheer', { y: 3.25 }]]);
    // 牛金三百人出城挑战，被围
    const NJ = [1.6, 1.6];
    s.actor(makeFigure('niujin'), M * 0.92, [[0, GX, GZ, 60, 'run'], [0.26, ...NJ, 60, 'fight'], [1.38, ...NJ, 60, 'fight'], [1.44, ...NJ, -60, 'run'], [1.6, GX, GZ, -60, 'run'], [1.64, GX, GZ, -60, 'run', { vis: false }]]);
    [[0.6, 3.2], [2.9, 0.2]].forEach(([x, z], i) => s.actor(sol('cao', i ? 'shield' : 'pike', i), E, [[0, GX, GZ, 60, 'run'], [0.3 + i * 0.04, x, z, 60, 'fight'], [1.4 + i * 0.03, x, z, -60, 'run'], [1.6 + i * 0.03, GX, GZ, -60, 'run'], [1.66, GX, GZ, -60, 'run', { vis: false }]]));
    // 落在后面的一个：曹仁杀回去再救
    s.actor(sol('cao', 'pike', 1), E, [[0, GX, GZ, 60, 'run'], [0.36, 3.4, 3.6, 60, 'fight'], [1.5, 3.4, 3.6, 60, 'crouch'], [1.82, 3.4, 3.6, -60, 'run'], [1.96, GX, GZ, -60, 'run'], [1.99, GX, GZ, -60, 'run', { vis: false }]]);
    // 吴军合围
    [[5.4, 0.6], [4.6, 3.8], [1.8, 5.6], [-1.2, 4.2], [-1.6, 0.6], [0.6, -1.4], [4.0, -1.8], [7.0, 2.6]].forEach(([x, z], i) => { const a = Math.atan2(NJ[0] - x, NJ[1] - z) * 180 / Math.PI, yaw = clamp(Math.abs(a), 30, 70) * (a >= 0 ? 1 : -1), hit = i >= 4 && i <= 6;
      s.actor(sol('sun', i % 3 === 0 ? 'shield' : 'pike', i % 2), E, [[0, 14, z * 1.2 + 2, -60, 'run', { vis: false }], [0.3, 14, z * 1.2 + 2, -60, 'run'], [0.6 + i * 0.03, x, z, yaw, 'fight'], [1.26, x, z, yaw, 'fight', { fall: 0 }], ...(hit ? [[1.34, x + 0.6, z + 1.8, yaw, 'idle', { fall: 1 }], [1.7, x + 0.6, z + 1.8, yaw, 'idle', { fall: 1 }]] : [[1.5, x + 1.2, z + 0.8, yaw, 'guard'], [1.84, x + 1.2, z + 0.8, 60, 'run'], [1.99, x + 6, z + 2, 60, 'run']])]); });
    // 曹仁披甲上马，带数十骑冲入重围，救出牛金；又直还突之
    s.actor(makeFigure('caoren_h'), M, [[0, GX, GZ, 60, 'run', { vis: false }], [1.14, GX, GZ, 60, 'run'], [1.3, 0.2, 0.0, 60, 'fight'], [1.44, 0.4, 0.4, 60, 'fight'], [1.48, 0.4, 0.4, -60, 'run'], [1.6, -3.4, -1.8, -60, 'run'], [1.66, -3.4, -1.8, 60, 'run'], [1.8, 2.2, 3.0, 60, 'fight'], [1.86, 2.2, 3.0, -60, 'run'], [1.97, -3.2, -1.4, 40, 'idle']]);
    [[0.8, -0.2, 0x5a4a40], [-0.6, 1.2, 0x8a6a50]].forEach(([dx, dz, hc], i) => s.actor(sol('cao', 'pike', i, hc), E * 1.05, [[0, GX, GZ, 60, 'run', { vis: false }], [1.17 + i * 0.02, GX, GZ, 60, 'run'], [1.33, 0.2 + dx - 1.6, dz - 1.4, 60, 'fight'], [1.5, 0.2 + dx - 1.6, dz - 1.4, 60, 'fight'], [1.62, -2.6 + dx, -0.6 + dz * 1.4, 60, 'guard']]));
  },
  // 八、周瑜中箭，带伤巡营（江陵东，北岸）
  zhouyu(s) {
    s.prop(P.tent(), null, 7.0, -2.6, 0.85); s.prop(P.palisade(14), null, 3.2, -6.6).rotation.y = 0.15;
    // 上半：两军交战，周瑜跨马陷阵，流矢中右胁
    s.actor(makeFigure('zhouyu_h'), M, [[0, 9, 1.2, -62, 'run'], [0.3, 0.8, 1.0, -62, 'fight'], [0.52, 0.8, 1.0, -62, 'fight', { fall: 0 }], [0.6, 0.8, 1.0, -62, 'idle', { fall: 0.42 }], [0.72, 0.8, 1.0, 60, 'run', { fall: 0.42 }], [0.92, 7.4, 0.4, 60, 'run', { fall: 0.42 }], [0.98, 7.4, 0.4, 60, 'run', { fall: 0.42, vis: false }]]);
    s.prop(P.arrow(), (tau, t, o) => { const u = clamp((tau - 0.44) / 0.09, 0, 1); o.visible = tau > 0.44 && tau < 0.55; arc(o, u, [-7.5, 2.6, -1], [0.9, 2.5, 1.0], 1.4); }, 0, 0, 1.7);
    [[2.6, -2.2], [3.4, 3.4], [5.4, -0.6], [1.2, 4.6]].forEach(([x, z], i) => s.actor(sol('sun', i % 2 ? 'shield' : 'pike', i % 2), E, [[0, x + 9, z, -62, 'run'], [0.34 + i * 0.03, x - 1.6, z, -62, 'fight'], [0.62, x - 1.6, z, -62, 'guard'], [0.78, x + 0.6, z, -62, 'guard'], [1.0, 4.2 - (i % 2) * 2.6, 3.2 + Math.floor(i / 2) * 1.9, -50, 'idle'], [1.42 + i * 0.06, 4.2 - (i % 2) * 2.6, 3.2 + Math.floor(i / 2) * 1.9, -50, 'cheer']]));
    [[-3.4, -1.6, 'bow'], [-4.6, 2.4, 'pike'], [-2.4, 4.0, 'shield'], [-6.2, 0.2, 'bow']].forEach(([x, z, k], i) => s.actor(sol('cao', k, i % 2), E, [[0, -14, z, 62, 'run'], [0.24 + i * 0.03, x, z, 62, k === 'bow' ? 'shoot' : 'fight'], [0.7, x, z, 62, 'cheer'], [0.86, x - 1.6, z, 62, 'idle'], [1.02, -5.4 - (i % 2) * 2.2, -3.2 + i * 1.5, 62, 'guard'], [1.72 + i * 0.03, -5.4 - (i % 2) * 2.2, -3.2 + i * 1.5, -62, 'walk'], [1.98, -14, -3.2 + i * 1.5, -62, 'walk']]));
    // 下半：曹仁勒兵就阵；周瑜自起，案行军营，激扬吏士；曹仁退
    s.actor(makeFigure('caoren_h'), M, [[0, -14, 0.4, 62, 'run', { vis: false }], [0.98, -14, 0.4, 62, 'run'], [1.16, -5.6, 0.6, 62, 'point'], [1.5, -5.6, 0.6, 62, 'idle'], [1.7, -5.6, 0.6, -62, 'walk'], [1.96, -14, 0.6, -62, 'walk']]);
    s.actor(makeFigure('zhouyu'), M, [[0, 6.6, -0.6, -40, 'idle', { vis: false }], [1.2, 6.6, -0.6, -40, 'walk'], [1.34, 5.0, 1.2, -50, 'walk'], [1.62, 0.2, 1.6, -55, 'wave'], [1.8, 0.2, 1.6, -60, 'point']]);
    s.actor(makeFigure('chengpu'), M * 0.88, [[0, 8.2, 1.6, -40, 'idle', { vis: false }], [1.0, 8.2, 1.6, -40, 'idle'], [1.3, 8.2, 1.6, -50, 'walk'], [1.6, 3.0, -0.6, -50, 'idle']]);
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
