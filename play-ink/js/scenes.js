// 名场面：在舆图上搭一个小戏台，Q 版人物演出（像折子戏），镜头推近时出现，演完收起
import * as THREE from 'three';
import { inkMat, GRAD, hAt } from './world.js';
import * as QB from './qban.js';
import { SKIN, WHITE, INK } from './chars.js';
const { poseActor: pose } = QB;
const lerp = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const MC = {};
const mm = (c, cat = 1) => MC[c + '' + cat] || (MC[c + '' + cat] = inkMat(new THREE.MeshToonMaterial({ color: c, gradientMap: GRAD }), cat));
const fireM = inkMat(new THREE.MeshBasicMaterial({ color: '#d2401e', transparent: true, opacity: .95 }), .25), fireM2 = inkMat(new THREE.MeshBasicMaterial({ color: '#f09a28' }), .25);
function mesh(geo, c, x = 0, y = 0, z = 0, cat) { const m = new THREE.Mesh(geo, typeof c === 'string' || typeof c === 'number' ? mm(c, cat) : c); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; }
const box = (w, h, d, c, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z);
const cyl = (r0, r1, h, c, x, y, z, n = 12) => mesh(new THREE.CylinderGeometry(r0, r1, h, n), c, x, y, z);
const cone = (r, h, c, x, y, z, n = 12) => mesh(new THREE.ConeGeometry(r, h, n), c, x, y, z);
const SIDE = { cao: 0xc0442f, yuan: 0xd6a63c };
const put = (a, x, z, ry = 0) => { const r = a.root || a; r.position.x = x; r.position.z = z; r.rotation.y = ry; };
const mv = (a, p0, p1, u) => { const r = a.root || a, k = ease(cl(u)); r.position.x = lerp(p0[0], p1[0], k); r.position.z = lerp(p0[1], p1[1], k); };
const R = 1.2, L = -1.2; // 侧身朝镜头：R 面朝右，L 面朝左

// ---------- 道具 ----------
function parasol(c = 0xd6a63c) { // 麾盖：长杆伞盖，下垂流苏
  const g = new THREE.Group();
  g.add(cyl(.04, .04, 3.2, 0x5a3a22, 0, 1.6, 0, 6), cone(.95, .45, c, 0, 3.25, 0, 16), cyl(.95, .95, .22, 0xb8862a, 0, 2.95, 0, 16), mesh(new THREE.SphereGeometry(.1, 8, 6), 0xe0c060, 0, 3.5, 0));
  return g;
}
function flag(c, h = 2.6) { // 旌：竖挂长条，杆头羽饰
  const g = new THREE.Group();
  g.add(cyl(.035, .035, h, 0x5a3a22, 0, h / 2, 0, 6), box(.04, 1.1, .4, c, 0, h - .65, .22), cone(.09, .3, INK, 0, h + .1, 0, 6));
  return g;
}
function cart() { // 辎重车：车厢、两轮、粮袋
  const g = new THREE.Group();
  g.add(box(1.5, .35, .9, 0x8a6a46, 0, .55, 0), box(1.3, .4, .75, 0xd8c8a0, 0, .9, 0), box(.9, .06, .06, 0x6a4a2e, -1.1, .55, .25), box(.9, .06, .06, 0x6a4a2e, -1.1, .55, -.25));
  for (const z of [-.5, .5]) { const w = cyl(.38, .38, .08, 0x4a3a2a, 0, .38, z, 14); w.rotation.x = Math.PI / 2; g.add(w); }
  return g;
}
function tent(c = 0xe8dcc0, r = 1.3) { const g = new THREE.Group(); g.add(cyl(r, r, .9, c, 0, .45, 0, 10), cone(r * 1.15, 1.0, 0x5a4e44, 0, 1.4, 0, 10), flag(0xc0442f, 2.4)); g.children[2].position.set(0, .4, 0); return g; }
function granary() { const g = new THREE.Group(); g.add(cyl(.8, .9, 1.2, 0xe6d6a8, 0, .6, 0, 14), cone(1.05, .8, 0x6a5a40, 0, 1.6, 0, 14)); return g; }
function stakes(n, x0, z0, x1, z1) { const g = new THREE.Group(); for (let i = 0; i < n; i++) { const u = i / (n - 1); const s = cone(.09, .9, 0x7a5a3a, lerp(x0, x1, u), .45, lerp(z0, z1, u), 5); g.add(s); } g.add(box(Math.hypot(x1 - x0, z1 - z0), .07, .07, 0x6a4a2e, (x0 + x1) / 2, .55, (z0 + z1) / 2)); g.children[n].rotation.y = -Math.atan2(z1 - z0, x1 - x0); return g; }
function fire() { // 火：几层锥体，逐帧抖动
  const g = new THREE.Group(), parts = [];
  for (let i = 0; i < 6; i++) { const a = i * 2.1, r = i ? .35 : 0, m = new THREE.Mesh(new THREE.ConeGeometry(.28 + (i ? 0 : .15), 1.1, 7), i % 2 ? fireM2 : fireM); m.position.set(Math.cos(a) * r, .5, Math.sin(a) * r); g.add(m); parts.push({ m, ph: i * 1.7 }); }
  g.userData.tick = t => { for (const p of parts) { const k = .75 + .35 * Math.sin(t * 11 + p.ph) + .15 * Math.sin(t * 23 + p.ph * 2); p.m.scale.set(1, k * 1.3, 1); p.m.position.y = .5 * k * 1.3; } };
  return g;
}
function tower() { // 楼橹：四柱高台，护栏
  const g = new THREE.Group(), h = 2.2;
  for (const [x, z] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) g.add(box(.1, h, .1, 0x6a4a2e, x, h / 2, z));
  g.add(box(1.3, .1, 1.3, 0x8a6a46, 0, h, 0), box(1.3, .35, .06, 0x8a6a46, 0, h + .2, .62), box(.06, .35, 1.3, 0x8a6a46, .62, h + .2, 0), box(.06, .35, 1.3, 0x8a6a46, -.62, h + .2, 0), box(1.3, .35, .06, 0x8a6a46, 0, h + .2, -.62));
  return g;
}
function trebuchet() { // 发石车：架子、可转动的长杆
  const g = new THREE.Group();
  g.add(box(1.6, .12, 1.0, 0x6a4a2e, 0, .1, 0));
  for (const z of [-.4, .4]) { const a = box(.1, 1.6, .1, 0x6a4a2e, -.3, .8, z), b = box(.1, 1.6, .1, 0x6a4a2e, .3, .8, z); a.rotation.z = -.2; b.rotation.z = .2; g.add(a, b); }
  const arm = new THREE.Group(); arm.position.set(0, 1.5, 0); arm.add(box(2.6, .08, .08, 0x7a5a3a, .6, 0, 0), box(.35, .35, .35, 0x4a4a48, -.7, -.2, 0)); g.add(arm); g.userData.arm = arm;
  return g;
}
const stone = () => mesh(new THREE.SphereGeometry(.22, 8, 6), 0x6a6460);
const arrowG = new THREE.CylinderGeometry(.015, .015, .7, 4).rotateZ(Math.PI / 2);
const scrollG = new THREE.CylinderGeometry(.07, .07, .4, 6).rotateZ(Math.PI / 2);
function arc(o, a, b, u, h) { o.position.set(lerp(a[0], b[0], u), lerp(a[1], b[1], u) + Math.sin(u * Math.PI) * h, lerp(a[2], b[2], u)); }
function stage(r = 9.5) { // 戏台：一块淡墨圆形地，周围留白
  const g = new THREE.Group();
  const d = mesh(new THREE.CylinderGeometry(r, r * 1.04, .2, 56), 0xeee4c8); d.position.y = .02; d.receiveShadow = true; g.add(d);
  return g;
}
const soldier = (side, k) => { const s = QB.soldier(side, k); s.root.scale.setScalar(.8); return s; };
const riderS = (side, k, horseC) => { const sp = { robe: SIDE[side], face: { eye: 'dot', brow: 0, mouth: 'line', blush: 1 }, acc: [['ironHelm', side === 'yuan' ? 0x6a5a3a : 0x4a4c52]], prop: 'spear' }; const r = QB.rider('_x', Object.assign(sp, { horse: horseC })); r.h.ph = k * 1.3; r.a.ph = k; return r; };
const poseR = (r, hm, am, t) => { pose(r.h, hm, t); pose(r.a, am, t); };

export function makeScenes(scene, { anchor, endOf, placeXZ }) {
  const list = [];
  function def(o) {
    const G = new THREE.Group(); G.visible = false; scene.add(G);
    const [x, z] = o.at, s = o.d * .048;
    let y = -1e9; for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; y = Math.max(y, hAt(x + Math.cos(a) * 9 * s, z + Math.sin(a) * 9 * s)); } y = Math.max(y, hAt(x, z));
    G.position.set(x, y + .1 * s, z); G.rotation.y = o.yaw; G.scale.setScalar(s); G.add(stage());
    const st = o.build(G);
    G.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    list.push({ ...o, G, st, s, x, z, y });
  }
  const at = (id, dx = 0, dz = 0) => { const [x, z] = placeXZ(id); return [x + dx, z + dz]; };

  // 田丰举杖击地
  def({ id: 'tianfeng', at: at('ye', 0, 2500), d: 4200, yaw: -.25, t0: anchor('liubei', 26), t1: anchor('liubei', 34), build(G) {
    const yuan = QB.person('yuan_main'), tf = QB.person('tianfeng'), mat = box(1.6, .05, 1.2, 0x9a3a2a, 1.6, .05, 0);
    put(yuan, 1.6, 0, L); put(tf, -1.4, .2, R); G.add(mat, yuan.root, tf.root, tent(0xf0e4c8, 1.6)); G.children[G.children.length - 1].position.set(2.8, 0, -2.4);
    const sc = [0, 1, 2].map(k => { const s = soldier('yuan', k); put(s, 3.6 + k * .9, -.8 - k * .3, L); G.add(s.root); return s; });
    return { yuan, tf, sc };
  }, tick(t, l, S) { pose(S.yuan, 'sit', t); pose(S.tf, l < 2 ? 'talk' : 'chop', t * (l < 2 ? 1 : .7)); for (const s of S.sc) pose(s, 'idle', t); } });

  // 关羽望见颜良麾盖，策马刺良于万众之中
  def({ id: 'yanliang', at: at('baima', -1500, 2500), d: 5200, yaw: -.15, t0: anchor('baima_relief', 30), t1: endOf('baima_relief') - 1, build(G) {
    const yl = QB.person('yanliang'), gy = QB.rider('guanyu'), ps = parasol(), drum = cyl(.4, .4, .5, 0x8a3a2a, 6, .6, -1.2, 14);
    put(yl, 4.7, .5, L); ps.position.set(5.2, 0, .1); G.add(yl.root, gy.root, ps, drum);
    const ys = []; for (let k = 0; k < 8; k++) { const s = soldier('yuan', k); s.home = [1.4 + (k % 4) * .95 + (k < 4 ? 0 : .45), (k < 4 ? -.9 : -2.0) + (k % 2) * .2]; put(s, ...s.home, L); G.add(s.root); ys.push(s); }
    const fl = [flag(SIDE.yuan), flag(SIDE.yuan)]; fl[0].position.set(3.2, 0, -2); fl[1].position.set(6.6, 0, .8); G.add(...fl);
    const zl = riderS('cao', 1, 0x8a6a4a), cr = riderS('cao', 2, 0x5a4a3a); G.add(zl.root, cr.root);
    return { yl, gy, ps, ys, zl, cr };
  }, tick(t, l, S) {
    // 0–3.2 冲锋穿阵；3.2–4 刺；之后颜良倒地，关羽回马，袁军四散
    const hit = 3.4;
    if (l < hit) { mv(S.gy, [-9, .9], [3.7, .8], l / hit); S.gy.root.rotation.y = R; poseR(S.gy, 'run', 'fight', t); }
    else if (l < hit + 1.2) { put(S.gy, 3.7, .8, R); poseR(S.gy, 'idle', 'fight', t * 1.6); }
    else { mv(S.gy, [3.7, .8], [-8, 1.2], (l - hit - 1.2) / 3.5); S.gy.root.rotation.y = L; poseR(S.gy, 'run', 'cheer', t); }
    for (const [r, k] of [[S.zl, 0], [S.cr, 1]]) { mv(r, [-12 - k * 1.5, -2.2 - k * 1.2], [-5 - k, -2.4 - k * 1.1], (l - 1) / 3); r.root.rotation.y = R; poseR(r, l < 4 ? 'run' : 'idle', l < 4 ? 'fight' : 'cheer', t); }
    if (l < hit + .4) { pose(S.yl, l < hit - 1 ? 'point' : 'hurt', t); S.yl.root.rotation.x = 0; S.ps.rotation.z = 0; }
    else { pose(S.yl, 'lie', t); S.ps.rotation.z = -Math.min(1.35, (l - hit - .4) * 2.2); }
    S.ys.forEach((s, k) => { if (l < 1.8) { pose(s, 'fight', t); put(s, ...s.home, L); } else if (l < hit + 1.6) { pose(s, 'cower', t); put(s, s.home[0], s.home[1] + -.7 * ease(cl((l - 1.8) * 1.5)), L); } else { mv(s, [s.home[0], s.home[1] - .7], [s.home[0] + 6, s.home[1] * 2.5], (l - hit - 1.6) / 4); s.root.rotation.y = 1.9; pose(s, 'run', t); } });
  } });

  // 延津南阪：卸鞍放马、辎重诱敌，文丑来抢，曹骑突击
  {
    const a = anchor('yanjin', 28), b = anchor('yanjin', 38), c = anchor('yanjin', 46);
    def({ id: 'wenchou', at: at('yanjin', 3000, 6000), d: 5600, yaw: -.2, t0: a, t1: endOf('yanjin') - 1, build(G) {
      const cao = QB.person('cao_main'), hill = mesh(new THREE.SphereGeometry(4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xd8cba8); hill.scale.set(1, .32, .8); hill.position.set(-5.6, 0, -2.8);
      put(cao, -5.4, -2.2, R); cao.root.position.y = .95; G.add(hill, cao.root);
      const horses = [0x8a6a4a, 0x5a4a3a, 0xa8805a].map((c, k) => { const h = QB.horse(c); h.root.scale.setScalar(1.1); h.ph = k * 2; h.home = [-4.2 + k * 1.3, -.2 + (k % 2) * .7]; put(h, ...h.home, k % 2 ? L : R); G.add(h.root); return h; });
      const sit = [0, 1, 2].map(k => { const s = soldier('cao', k); put(s, -4.4 + k * 1.2, 2.0 + (k % 2) * .3, R); G.add(s.root); return s; });
      const carts = [0, 1, 2].map(k => { const c = cart(); c.position.set(.8 + k * 1.7, 0, -1.4 - k * .3); c.rotation.y = .2; G.add(c); return c; });
      const wc = QB.rider('wenchou'); G.add(wc.root);
      const yr = [0, 1, 2].map(k => { const r = riderS('yuan', k, [0x6a5a4a, 0x9a8a6a, 0x4a3a2a][k]); G.add(r.root); return r; });
      const cr = [0, 1, 2].map(k => { const r = riderS('cao', k, [0x8a6a4a, 0x5a4a3a, 0xa8805a][k]); r.root.visible = false; G.add(r.root); return r; });
      return { cao, horses, sit, carts, wc, yr, cr };
    }, tick(t, l, S) {
      const T = l + a, lb = T - b, lc = T - c;
      pose(S.cao, lc > 0 && lc < 3 ? 'point' : lb > 0 ? 'talk' : 'idle', t);
      // 文丑和袁骑：b 后从右边赶到，散开抢辎重；c 后被冲散，文丑落马
      const yHome = [[1.6, -.2], [3.6, -.6], [5.4, -.9]];
      if (lb < 0) { S.wc.root.visible = false; for (const r of S.yr) r.root.visible = false; }
      else {
        S.wc.root.visible = true; for (const r of S.yr) r.root.visible = true;
        S.yr.forEach((r, k) => { if (lc < 0) { mv(r, [11 + k * 1.2, -1.2 + k * .2], yHome[k], lb / 3.5); r.root.rotation.y = L; poseR(r, lb < 3.5 ? 'run' : 'idle', lb < 3.5 ? 'idle' : 'cheer', t); } else { mv(r, yHome[k], [12, yHome[k][1] - 1.5], (lc - 1.5) / 3); r.root.rotation.y = lc < 1.5 ? L : 1.9; poseR(r, lc < 1.5 ? 'idle' : 'run', lc < 1.5 ? 'fight' : 'cower', t); } });
        if (lc < 2) { mv(S.wc, [12, 1.2], [4.4, .9], lb / 4); S.wc.root.rotation.y = L; poseR(S.wc, lb < 4 ? 'run' : 'idle', lc > 0 ? 'fight' : lb < 4 ? 'idle' : 'point', t); S.wc.a.root.position.set(0, 1.05, -.05); S.wc.a.root.rotation.set(0, 0, 0); }
        else { put(S.wc, 4.4, .9, L); pose(S.wc.h, 'idle', t); const u = cl((lc - 2) / .8); S.wc.a.root.position.set(lerp(0, -.2, u), lerp(1.05, -.5, u), lerp(-.05, 1.1, u)); pose(S.wc.a, u < 1 ? 'tumble' : 'lie', u < 1 ? t : t); if (u >= 1) S.wc.a.root.rotation.set(0, 0, 0); }
      }
      // 曹军：c 前坐着、马在吃草；c 时上马突击
      S.sit.forEach(s => { s.root.visible = lc < 0; pose(s, lb > 0 ? 'cower' : 'sit', t); });
      S.horses.forEach((h, k) => { h.root.visible = lc < 0; pose(h, 'eat', t); });
      S.cr.forEach((r, k) => { r.root.visible = lc >= 0; if (lc < 0) return; const h = S.horses[k].home; mv(r, h, [.4 + k * .9, -.6 + k * .5], lc / 2); r.root.rotation.y = R; poseR(r, lc < 2 ? 'run' : 'idle', 'fight', t); });
    } });
  }

  // 土山高橹、霹雳车、地道长堑
  {
    const a = anchor('standoff', 20), b = anchor('standoff', 30), c = anchor('standoff', 46);
    def({ id: 'pili', at: at('guandu', 1500, -5000), d: 5600, yaw: -.1, t0: a, t1: anchor('standoff', 56), build(G) {
      const mound = mesh(new THREE.ConeGeometry(3.2, 1.6, 18), 0xc8b48a); mound.position.set(5.2, .8, -1.4); G.add(mound);
      const tw = [tower(), tower()]; tw[0].position.set(4.4, 1.25, -1.2); tw[1].position.set(6.2, .9, -.6); G.add(...tw);
      const archers = tw.map((w, k) => { const s = soldier('yuan', k + 3); s.root.position.set(0, 2.25, 0); s.root.rotation.y = L; s.root.scale.setScalar(.7); w.add(s.root); return s; });
      G.add(stakes(9, -2.6, -3.2, -2.2, 3.2));
      const tn = tent(); tn.position.set(-6, 0, -2.2); G.add(tn);
      const cs = [0, 1, 2, 3].map(k => { const s = soldier('cao', k); s.home = [-3.6 + (k % 2) * 1.0, -1.8 + Math.floor(k / 2) * 1.1]; put(s, ...s.home, R); G.add(s.root); return s; });
      const tb = trebuchet(); tb.position.set(-5.2, 0, 1.6); G.add(tb);
      const st = stone(); st.visible = false; G.add(st);
      const arrows = []; for (let i = 0; i < 7; i++) { const m = mesh(arrowG, 0x3a3030); m.visible = false; G.add(m); arrows.push(m); }
      const trench = box(.6, .06, 5.6, 0x4a4036, -1.4, .1, 0); trench.visible = false; G.add(trench);
      const yj = QB.person('yujin'); put(yj, -3.4, 2.4, R); yj.root.visible = false; G.add(yj.root);
      return { tw, archers, cs, tb, st, arrows, trench, yj };
    }, tick(t, l, S) {
      const T = l + a, lb = T - b, lc = T - c;
      // 袁军从楼橹放箭（c 前）
      S.arrows.forEach((m, i) => { const u = ((T * .45 + i / 7) % 1), on = lb < 0 || (S.tw[i % 2].userData.down ?? 1e9) > T; m.visible = on && lc < 0; if (!m.visible) return; const fx = S.tw[i % 2].position; arc(m, [fx.x - .5, fx.y + 2.6, fx.z], [-4.2 - (i % 3) * .6, .3, -1 + (i % 4) * .7], u, 2.2); m.rotation.y = 0; m.rotation.z = -Math.cos(u * Math.PI) * .8; });
      S.archers.forEach((s, k) => { s.root.visible = Math.abs(S.tw[k].rotation.z) < .3; pose(s, 'point', t); });
      // 发石车：c 前每 3.2 秒一发，第一发打倒近处楼橹，第二发打倒远处
      const arm = S.tb.userData.arm, P = 3.2;
      if (lb < 0) { arm.rotation.z = -.5; S.st.visible = false; S.tw.forEach(w => { w.rotation.z = 0; w.userData.down = undefined; }); }
      else {
        const n = Math.floor(lb / P), f = (lb % P) / P;
        arm.rotation.z = f < .15 ? lerp(-.5, 1.1, f / .15) : f < .5 ? 1.1 : lerp(1.1, -.5, (f - .5) / .5);
        const k = Math.min(n, 1), w = S.tw[k], tp = [w.position.x, w.position.y + 2.4, w.position.z];
        S.st.visible = f > .12 && f < .55 && lc < 0; if (S.st.visible) arc(S.st, [-5.8, 2.6, 1.6], tp, (f - .12) / .43, 3.2);
        S.tw.forEach((w, i) => { const td = b + i * P + .55 * P; w.userData.down = td; const u = cl((T - td) / .9); w.rotation.z = -u * 1.25; w.position.y = (i ? .9 : 1.25) - u * .5; });
      }
      S.cs.forEach((s, k) => { if (lc < 0) { pose(s, lb < 0 ? 'cower' : 'cheer', t); put(s, ...s.home, R); s.root.visible = true; } else { s.root.visible = k < 3; put(s, -1.4 + (k - 1) * .2, -1.8 + k * 1.8, R); pose(s, 'chop', t); } });
      S.trench.visible = lc > 0; S.trench.scale.z = cl(lc / 3, .05, 1);
      S.yj.root.visible = lc > 0; pose(S.yj, 'fight', t);
    } });
  }

  // 许攸夜投，曹操跣足出迎
  {
    const a = anchor('wuchao', 0), b = anchor('wuchao', 8);
    def({ id: 'xuyou', at: at('guandu', -1500, 1500), d: 4200, yaw: -.2, t0: a, t1: anchor('wuchao', 20), build(G) {
      const tn = tent(0xf0e4c8, 1.8); tn.position.set(-4.4, 0, -2.4); G.add(tn);
      const cao = QB.person('cao_main', { shoe: SKIN }), xy = QB.person('xuyou');
      G.add(cao.root, xy.root);
      const torch = [[-2.2, -1.4], [2.8, -1.6]].map(([x, z]) => { const g = new THREE.Group(); g.add(cyl(.05, .05, 1.8, 0x5a3a22, 0, .9, 0, 6)); const f = fire(); f.position.y = 1.8; f.scale.setScalar(.45); g.add(f); g.position.set(x, 0, z); G.add(g); return f; });
      const gd = [0, 1].map(k => { const s = soldier('cao', k); put(s, -5.6 + k * 2.4, -.6, R); G.add(s.root); return s; });
      return { cao, xy, torch, gd };
    }, tick(t, l, S) {
      const lb = l + a - b;
      for (const f of S.torch) f.userData.tick(t);
      for (const s of S.gd) pose(s, 'idle', t);
      if (lb < 0) {
        mv(S.xy, [8, 1], [1.1, .6], l / 3.2); S.xy.root.rotation.y = L; pose(S.xy, l < 3.2 ? 'walk' : 'bow', t);
        mv(S.cao, [-4.2, -1.2], [-.9, .6], (l - 1.6) / 1.8); S.cao.root.rotation.y = R; pose(S.cao, l < 1.6 ? 'idle' : l < 3.4 ? 'run' : 'laugh', t);
      } else {
        put(S.cao, -1.3, .4, R); put(S.xy, 1.3, .4, L); pose(S.cao, 'sit', t); pose(S.xy, 'sit', t);
        const who = Math.floor(lb / 2.2) % 2; if (who) { pose(S.xy, 'point', t); S.xy.root.position.y = -.24; } else { S.xy.root.position.y = 0; }
      }
    } });
  }

  // 乌巢：攻营、袁骑来救、纵火
  {
    const a = anchor('wuchao', 40), b = anchor('wuchao', 50), c = anchor('wuchao', 60);
    def({ id: 'wuchao', at: at('wuchao', 0, 0), d: 5800, yaw: -.2, t0: a, t1: endOf('wuchao') - .5, build(G) {
      const gr = [[3.4, -2.2], [5.4, -1.8], [4.4, -.2], [6.6, .2], [7.2, -2.6]].map(([x, z]) => { const g = granary(); g.position.set(x, 0, z); G.add(g); const f = fire(); f.position.set(x, .3, z); f.scale.setScalar(.01); G.add(f); return { g, f }; });
      G.add(stakes(10, 1.8, -3.6, 1.8, 2.4));
      const cq = QB.person('chunyu'); put(cq, 2.6, .9, L); G.add(cq.root);
      const ys = [0, 1, 2].map(k => { const s = soldier('yuan', k); put(s, 2.2 + k * .5, -1.4 + k * .9, L); G.add(s.root); return s; });
      const cao = QB.person('cao_main'); put(cao, -5.4, -.6, R); G.add(cao.root);
      const cs = [0, 1, 2, 3].map(k => { const s = soldier('cao', k + 1); s.home = [-1.2 + (k % 2) * .9, -1.6 + k * 1.1]; put(s, ...s.home, R); G.add(s.root); return s; });
      const yr = [0, 1].map(k => { const r = riderS('yuan', k, 0x6a5a4a); r.root.visible = false; G.add(r.root); return r; });
      return { gr, cq, ys, cao, cs, yr };
    }, tick(t, l, S) {
      const T = l + a, lb = T - b, lc = T - c;
      pose(S.cao, lb > 0 && lb < 4 ? 'point' : 'cheer', t);
      S.cs.forEach((s, k) => { if (lc < 0) { mv(s, s.home, [s.home[0] + 1.2, s.home[1]], l / 3); pose(s, 'fight', t); } else { mv(s, [s.home[0] + 1.2, s.home[1]], [3 + k * .9, -2.8 + k * 1.2], lc / 2); pose(s, lc < 2 ? 'run' : 'cheer', t); } s.root.rotation.y = R; });
      S.ys.forEach(s => { s.root.visible = lc < 2; pose(s, lc < 0 ? 'fight' : 'cower', t); });
      if (lc < .5) pose(S.cq, 'fight', t); else pose(S.cq, 'lie', t);
      S.yr.forEach((r, k) => { r.root.visible = lb > 0; if (lb < 0) return; mv(r, [-12, 3.6 + k], [-7.6, 2.4 + k * .8], lb / 6); r.root.rotation.y = R; poseR(r, 'run', 'fight', t); });
      S.gr.forEach((g, i) => { const u = cl((lc - i * .5) / 1.5); g.f.visible = u > 0; g.f.scale.setScalar(lerp(.3, 2.1, u)); g.f.userData.tick(t + i); });
    } });
  }

  // 张郃、高览来降
  {
    const a = anchor('collapse', 12);
    def({ id: 'zhanghe', at: at('guandu', 2000, -3000), d: 4400, yaw: -.15, t0: a, t1: anchor('collapse', 20), build(G) {
      const cao = QB.person('cao_main'), zh = QB.person('zhanghe'), gl = QB.person('gaolan');
      put(cao, -2.2, 0, R); G.add(cao.root, zh.root, gl.root);
      const cs = [0, 1, 2].map(k => { const s = soldier('cao', k); put(s, -4 - (k % 2) * .9, -1.2 + k * 1.1, R); G.add(s.root); return s; });
      const ys = [0, 1, 2, 3].map(k => { const s = soldier('yuan', k + 1); put(s, 4 + (k % 2) * 1, -1.4 + k * .9, L); G.add(s.root); return s; });
      const fl = flag(SIDE.cao); fl.position.set(-3.2, 0, -1.8); G.add(fl);
      return { cao, zh, gl, cs, ys };
    }, tick(t, l, S) {
      mv(S.zh, [5, -.9], [1.2, -.8], l / 2.4); mv(S.gl, [5.6, .9], [1.6, .9], l / 2.6); S.zh.root.rotation.y = S.gl.root.rotation.y = L;
      pose(S.zh, l < 2.4 ? 'walk' : 'kneel', t); pose(S.gl, l < 2.6 ? 'walk' : 'kneel', t);
      pose(S.cao, l < 3 ? 'idle' : 'laugh', t);
      for (const s of S.cs) pose(s, 'idle', t);
      for (const s of S.ys) pose(s, l < 3 ? 'walk' : 'bow', t);
    } });
  }

  // 焚书
  {
    const a = anchor('epilogue', 0);
    def({ id: 'fenshu', at: at('guandu', -1000, 1000), d: 4000, yaw: -.2, t0: a, t1: anchor('epilogue', 10), build(G) {
      const cao = QB.person('cao_main', { prop: 'scroll' }), br = new THREE.Group(); br.add(cyl(.7, .45, .6, 0x5a4a3a, 0, .5, 0, 14)); const f = fire(); f.position.y = .8; f.scale.setScalar(.9); br.add(f); br.position.set(.8, 0, .2);
      put(cao, -1.4, .2, R); G.add(cao.root, br);
      const sc = [0, 1, 2, 3].map(() => { const m = mesh(scrollG, 0xe8dcb8); G.add(m); return m; });
      const pile = box(1.2, .5, .8, 0x8a6a46, -3.4, .25, -1); G.add(pile); for (let i = 0; i < 5; i++) G.add(mesh(scrollG, 0xe8dcb8, -3.8 + i * .2, .6, -1 + (i % 2) * .2));
      const s1 = soldier('cao', 1); put(s1, -2.6, -1.6, R); G.add(s1.root);
      return { cao, f, sc, s1 };
    }, tick(t, l, S) {
      S.f.userData.tick(t); pose(S.cao, 'give', t); pose(S.s1, 'idle', t);
      S.sc.forEach((m, i) => { const u = ((l * .5 + i / 4) % 1); arc(m, [-.9, 1.3, .3], [.8, .9, .2], u, 1.1); m.visible = u < .95; m.rotation.x = u * 6; });
    } });
  }

  return {
    list,
    // 每帧：演出窗口内显示，镜头远了就收起（搭台、收台用缩放）
    update(t, cam) {
      for (const V of list) {
        const on = t >= V.t0 - .2 && t < V.t1 + .6;
        if (!on) { V.G.visible = false; continue; }
        const dc = cam.position.distanceTo(V.G.position), near = dc < V.d * 3;
        const k = Math.min(cl((t - V.t0 + .2) / .8), cl((V.t1 + .6 - t) / .6));
        V.G.visible = near && k > .01; if (!V.G.visible) continue;
        V.G.scale.setScalar(V.s * ease(k)); V.G.scale.y = V.s * ease(k);
        V.tick(t, Math.max(0, t - V.t0), V.st);
      }
    },
    // 正在演出的戏台附近不显示兵牌，免得和戏里的人物重复
    hides(t, x, z) { for (const V of list) if (t >= V.t0 - .5 && t < V.t1 + .8 && Math.hypot(x - V.x, z - V.z) < V.s * 16) return true; return false; },
  };
}
