// 军阵：实例化小人，按关键帧移动、列阵、交战、溃散、阵亡。任意时刻可重算（拖动时间轴不乱）。
import * as THREE from 'three';
import { hAt } from './world.js';
const lerp = (a, b, t) => a + (b - a) * t, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lerpAng = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t; };
let seed = 101; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const O = new THREE.Object3D();
export const ARMIES = [];
export class Army {
  // o: {name, geo, mat, cols, rows, sp, kf:[{t,x,z,yaw,st,spread,dir}], cas:[{t0,t1,frac}], rider, loose}
  constructor(scene, o) {
    Object.assign(this, { sp: 1.6, spread: 1, rider: false, loose: .35 }, o);
    this.n = this.cols * this.rows;
    this.mesh = new THREE.InstancedMesh(o.geo, o.mat, this.n); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    scene.add(this.mesh);
    this.u = [];
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const u = { lx: (c - (this.cols - 1) / 2) * this.sp + (R() - .5) * this.sp * this.loose, lz: -(r - (this.rows - 1) / 2) * this.sp * (this.rider ? 1.7 : 1) + (R() - .5) * this.sp * this.loose, ph: R() * 6.28, rd: (R() - .5) * 1.6, rs: .6 + R() * .8, die: Infinity, side: R() < .5 ? -1 : 1, dead: null };
      this.u.push(u);
    }
    for (const c of (this.cas || [])) for (const u of this.u) if (u.die === Infinity && R() < c.frac) u.die = lerp(c.t0, c.t1, R());
    this.kf.sort((a, b) => a.t - b.t);
    ARMIES.push(this);
  }
  seg(t) {
    const K = this.kf; let k = 0; while (k + 1 < K.length && K[k + 1].t <= t) k++;
    const a = K[k], b = K[Math.min(k + 1, K.length - 1)], u = b === a || t < a.t ? 0 : cl((t - a.t) / (b.t - a.t));
    return { a, b, u, k };
  }
  center(t) { const { a, b, u } = this.seg(t); return [lerp(a.x, b.x, u), lerp(a.z, b.z, u), lerpAng(a.yaw, b.yaw, u)]; }
  get side() { return this.geo.userData?.side || null; }
  state(t) { return this.seg(t).a.st || 'hold'; }
  // 第一个溃散关键帧的时间
  routT() { const k = this.kf.find(k => k.st === 'rout'); return k ? k.t : Infinity; }
  pos(i, t) {
    const U = this.u[i], { a, b, u } = this.seg(t), st = a.st || 'hold';
    const cx = lerp(a.x, b.x, u), cz = lerp(a.z, b.z, u), yaw = lerpAng(a.yaw, b.yaw, u), sp = lerp(a.spread ?? 1, b.spread ?? 1, u);
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    let x = cx + (U.lx * cs + U.lz * sn) * sp, z = cz + (-U.lx * sn + U.lz * cs) * sp, fy = yaw, bob = 0, lean = 0;
    const moving = (b !== a && (a.x !== b.x || a.z !== b.z) && u < 1);
    if (moving) bob = Math.abs(Math.sin(t * (st === 'charge' ? 9 : 6) + U.ph)) * (this.rider ? (st === 'charge' ? .35 : .15) : .08);
    if (st === 'melee') { x += Math.sin(t * 1.7 + U.ph) * 1.1; z += Math.cos(t * 1.3 + U.ph * 1.3) * 1.1; fy += Math.sin(t * 2 + U.ph) * .6; lean = Math.max(0, Math.sin(t * 5 + U.ph)) * .25; }
    if (st === 'rout' || (a.st !== 'rout' && this.routT() <= t)) {
      const rt = this.routT(), d = (a.dir ?? this.kf.find(k => k.st === 'rout').dir ?? yaw + Math.PI) + U.rd, s = (t - rt) * U.rs * (this.rider ? 9 : 4.5);
      x += Math.sin(d) * s; z += Math.cos(d) * s; fy = d; bob = Math.abs(Math.sin(t * 8 + U.ph)) * .12;
    }
    if (st === 'charge') lean = .12;
    return [x, z, fy, bob, lean];
  }
  update(t) {
    const m = this.mesh, st = this.state(t);
    const vis = st !== 'gone' && !(this.hideBefore && t < this.kf[0].t) && !(this.hideAfter && t > this.hideAfter);
    m.visible = vis; if (!vis) return;
    // 静止持阵且无伤亡变化时，不必每帧重算
    const sg = this.seg(t), still = (sg.a === sg.b || sg.u >= 1 || t < sg.a.t) && st === 'hold' && t < this.routT() && !(this.cas && this.cas.length);
    const key = still ? sg.k + (t < sg.a.t ? 'p' : 'q') : null;
    if (key && key === this._key) return; this._key = key;
    for (let i = 0; i < this.n; i++) {
      const U = this.u[i];
      if (t >= U.die) {
        if (!U.dead) { const p = this.pos(i, U.die); U.dead = [p[0], hAt(p[0], p[1]), p[1], p[2]]; }
        O.position.set(U.dead[0], U.dead[1] + .15 + (this.yOff || 0), U.dead[2]); O.rotation.set(0, U.dead[3], 0); O.rotateZ(U.side * Math.PI / 2 * (this.rider ? .9 : 1)); O.scale.setScalar(1);
      } else {
        const [x, z, fy, bob, lean] = this.pos(i, t);
        O.position.set(x, (this.yAbs ?? hAt(x, z)) + (this.yOff || 0) + bob, z); O.rotation.set(0, fy, 0); O.rotateX(lean); O.scale.setScalar(1);
      }
      O.updateMatrix(); m.setMatrixAt(i, O.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }
}
// 箭雨：从一组点射向另一组点的抛物线箭矢
export class Volley {
  constructor(scene, o) { // o: {from:[[x,z]...], to:[[x,z]...], n, t0, t1, period, h, mat}
    Object.assign(this, { n: 300, period: 3.2, h: 40 }, o);
    const g = this.geo || new THREE.CylinderGeometry(.03, .03, 1.6, 3).rotateX(Math.PI / 2);
    this.mesh = new THREE.InstancedMesh(g, this.mat || new THREE.MeshBasicMaterial({ color: '#1a1410' }), this.n); this.mesh.frustumCulled = false; scene.add(this.mesh);
    this.a = []; for (let i = 0; i < this.n; i++) { const f = this.from[Math.floor(R() * this.from.length)], to = this.to[Math.floor(R() * this.to.length)]; this.a.push({ f: [f[0] + (R() - .5) * (this.spread ?? 30), f[1] + (R() - .5) * (this.spread ?? 30)], to: [to[0] + (R() - .5) * (this.spread ?? 25), to[1] + (R() - .5) * (this.spread ?? 25)], ph: R() * .25 + Math.floor(R() * 3) * .33 }); }
  }
  update(t) {
    const on = t > this.t0 && t < this.t1; this.mesh.visible = on; if (!on) return;
    const p = new THREE.Vector3(), q = new THREE.Vector3();
    for (let i = 0; i < this.n; i++) {
      const A = this.a[i], u = ((t - this.t0) / this.period + A.ph) % 1;
      const P = u2 => { const x = lerp(A.f[0], A.to[0], u2), z = lerp(A.f[1], A.to[1], u2); return [x, lerp(hAt(A.f[0], A.f[1]) + 2, hAt(A.to[0], A.to[1]) + 1, u2) + Math.sin(u2 * Math.PI) * this.h, z]; };
      const a = P(u), b = P(Math.min(1, u + .02)); p.set(...a); q.set(...b);
      O.position.copy(p); O.lookAt(q); O.scale.setScalar(u > .97 ? 0 : 1); O.updateMatrix(); this.mesh.setMatrixAt(i, O.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
