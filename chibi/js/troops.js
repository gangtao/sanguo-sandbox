// 部队兵牌：Q 版主将 + 小兵，脚下淡圈，行军箭头，烟尘火光
import * as THREE from 'three';
import { S, SIDE, tokenAt, pathAt, lerp, clamp, sst, hash, focusAt } from './data.js';
import { addGlow, AT } from './atmos.js';
import { B, mk, OUT_THIN, WOOD, GOLD, makeFigure, makeSoldier, pose, poseHorse } from './chibi.js';
import { groundY, T as TER } from './terrain.js';
import { C, project } from './camera.js';

const NS = [0, 2, 4, 6, 8, 9];
export const TR = { list: [], fx: [], g: null };

export function flatMat(color, alpha) {
  return new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, a: { value: alpha } }, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 c; uniform float a; varying vec2 vU; void main(){ float r=length(vU-.5)*2.; float k=RING; gl_FragColor=vec4(c,a*k); 
      #include <colorspace_fragment>
    }`.replace('RING', alpha < 0 ? '1.' : '1.'),
  });
}
const ringGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);
function ringMat(color) {
  return new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, a: { value: 1 } }, depthTest: false, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 c; uniform float a; varying vec2 vU; void main(){ float r=length(vU-.5)*2.; float k=mix(.30,.62,smoothstep(.78,.9,r))*(1.-smoothstep(.95,1.,r)); gl_FragColor=vec4(c,a*k); 
      #include <colorspace_fragment>
    }`,
  });
}


// ───── Q 版战船：蒙冲斗舰（船身、女墙、桅帆、牙旗），火船加帷幕 ─────
const boatGeo = {};
export function makeBoat(side, kind = 'war') {
  const key = side + kind;
  if (!boatGeo[key]) {
    const c = SIDE[side], dk = new THREE.Color(c).multiplyScalar(0.7).getHex(), b = new B(), hull = 0x8a6a48, hullD = 0x6a5038, L = kind === 'skiff' ? 1.5 : 2.3, Wd = kind === 'skiff' ? 0.55 : 0.8;
    b.box(hull, L * 1.5, 0.42, Wd * 2, 0, 0.2, 0);
    b.add(new THREE.CylinderGeometry(0.001, Wd, 1, 4, 1).rotateY(Math.PI / 4), hull, [L * 0.75 + 0.45, 0.24, 0], [1, 0.9, 1.42], [0, 0, -Math.PI / 2 + 0.22]);
    b.add(new THREE.CylinderGeometry(0.001, Wd, 1, 4, 1).rotateY(Math.PI / 4), hullD, [-L * 0.75 - 0.3, 0.26, 0], [1, 0.6, 1.42], [0, 0, Math.PI / 2 - 0.3]);
    b.box(hullD, L * 1.5, 0.08, Wd * 2 + 0.1, 0, 0.02, 0);
    if (kind !== 'skiff') {
      // 女墙：两舷矮墙带垛口
      for (const z of [-Wd, Wd]) { b.box(c, L * 1.5, 0.2, 0.08, 0, 0.5, z); for (let i = -3; i <= 3; i++) b.box(c, 0.2, 0.14, 0.1, i * L * 0.22, 0.66, z); }
      b.box(dk, 0.08, 0.2, Wd * 2, L * 0.75, 0.5, 0).box(dk, 0.08, 0.2, Wd * 2, -L * 0.75, 0.5, 0);
      // 桅、帆、牙旗
      b.cyl(WOOD, 0.045, 0.055, 3.0, -0.25, 1.9, 0, null, 6).box(WOOD, 0.06, 0.06, 1.7, -0.25, 3.1, 0).box(WOOD, 0.05, 0.05, 1.7, -0.25, 1.35, 0);
      if (kind === 'fire') {
        b.box(0xf1e6cc, 0.04, 1.7, 1.6, -0.2, 2.22, 0).box(c, 0.05, 0.3, 1.62, -0.2, 2.6, 0);
        // 帷幕裹着柴草
        b.box(0xb8402e, L * 1.2, 0.5, Wd * 1.7, 0.1, 0.72, 0).box(0x8c2b22, L * 1.22, 0.08, Wd * 1.74, 0.1, 0.98, 0);
        for (let i = 0; i < 4; i++) b.sph(0xd9c060, 0.2, -0.9 + i * 0.6 + 0.1, 1.08, (i % 2 - 0.5) * 0.5, 1.3, 0.7, 1);
      } else b.box(0xf1e6cc, 0.04, 1.7, 1.6, -0.2, 2.22, 0).box(c, 0.05, 0.3, 1.62, -0.2, 2.6, 0).box(c, 0.05, 0.16, 1.62, -0.2, 1.75, 0);
      b.cyl(WOOD, 0.03, 0.03, 1.5, L * 0.72, 1.3, 0, null, 6).box(c, 0.6, 0.36, 0.04, L * 0.72 - 0.32, 1.85, 0).sph(GOLD, 0.06, L * 0.72, 2.08, 0);
    } else b.box(c, L * 1.5, 0.12, 0.06, 0, 0.46, Wd).box(c, L * 1.5, 0.12, 0.06, 0, 0.46, -Wd);
    boatGeo[key] = b.geo();
  }
  const g = new THREE.Group(); g.add(mk(boatGeo[key], OUT_THIN)); return g;
}
const waveGeo = new THREE.RingGeometry(0.8, 1, 24, 1, 0, Math.PI).rotateX(-Math.PI / 2);

function destMat(color) {
  return new THREE.ShaderMaterial({
    uniforms: { c: { value: new THREE.Color(color) }, a: { value: 1 } }, depthTest: false, depthWrite: false, transparent: true,
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 c; uniform float a; varying vec2 vU; void main(){ float r=length(vU-.5)*2.; float k=smoothstep(.72,.8,r)*(1.-smoothstep(.92,1.,r)); gl_FragColor=vec4(c,a*k);
      #include <colorspace_fragment>
    }`,
  });
}
export function buildTroops(scene) {
  const G = TR.g = new THREE.Group(); scene.add(G);
  for (const o of Object.values(S.tok)) {
    const g = new THREE.Group(); G.add(g);
    const ring = new THREE.Mesh(ringGeo, ringMat(SIDE[o.side])); ring.renderOrder = -3; g.add(ring);
    let turn = null; for (const bt of S.beats) for (const m of (bt.raw.moves || [])) if (m.id === o.id && m.side && m.side !== o.side) turn = m.side;
    const figs = [], ns = NS[o.size] ?? 2, leaders = o.lead || ['officer'];
    leaders.forEach((k, i) => { const f = makeFigure(k); f.slot = leaders.length === 1 ? [0, 0] : [i ? 0.62 : -0.5, i ? 0.25 : 0]; f.sc = i ? 0.9 : 1; f.lead = true; f.li = i; figs.push(f); });
    const slots = [];
    for (let r = 0; r < 3; r++) { const n = Math.min(3 + (r === 1 ? 1 : 0), ns - slots.length); for (let i = 0; i < n; i++) slots.push([(i - (n - 1) / 2) * 0.82 + (hash(o.idx * 9 + r * 3 + i) - 0.5) * 0.2, 0.85 + r * 0.72]); if (slots.length >= ns) break; }
    slots.forEach((sl, i) => {
      let kind = 'pike';
      if (i === 0 && o.canopy) { kind = 'canopy'; sl = [0.42, 0.62]; }
      else if (i === (o.canopy ? 1 : 0)) kind = 'flag';
      else if (i % 3 === 2) kind = 'shield';
      const f = makeSoldier(o.side, kind, i % 2); f.slot = sl; f.sc = 0.6; f.ph = i * 1.7; f.si = i; figs.push(f);
      // 换阵营（如刘琮降曹）：备一套新阵营的兵和旗，换边时改旗易帜
      if (turn) { const a = makeSoldier(turn, kind, i % 2); a.slot = sl; a.sc = 0.6; a.ph = f.ph; a.fig.visible = false; f.alt = a; }
    });
    for (const f of figs) { g.add(f.fig); if (f.alt) g.add(f.alt.fig); }
    // 战船：能上船的部队备一到三条船
    const boats = [], canBoat = o.boat || S.beats.some(bt => (bt.raw.moves || []).some(m => m.id === o.id && m.boat));
    if (canBoat) {
      const kind = o.boat === 'fire' ? 'fire' : o.size === 0 ? 'skiff' : 'war', nb = o.size >= 4 ? 3 : o.size >= 2 ? 2 : 1;
      for (let i = 0; i < nb; i++) { const bt = makeBoat(o.side, kind); bt.visible = false; g.add(bt); boats.push(bt); if (turn) { const a = makeBoat(turn, kind); a.visible = false; g.add(a); bt.alt = a; } }
    }
    // 行军箭头
    const N = 44, ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N * 6 + 3) * 3), 3));
    const am = new THREE.Mesh(ag, flatMat(SIDE[o.side], 0.42)); am.frustumCulled = false; am.renderOrder = -4; scene.add(am);
    // 夜行军的火把；行军目的地的落点圈
    const torch = new THREE.Group(), tb = new B(); tb.cyl(0x6a4a30, 0.035, 0.045, 1.5, 0, 0.75, 0, null, 6).cyl(0x3a3430, 0.07, 0.06, 0.14, 0, 1.5, 0, null, 6);
    torch.add(mk(tb.geo())); const fl = makeFlame(1, 0); fl.position.y = 1.52; fl.scale.setScalar(0.55); torch.add(fl); torch.userData.fl = fl; torch.visible = false; g.add(torch);
    const dest = new THREE.Mesh(ringGeo, destMat(SIDE[o.side])); dest.renderOrder = -3; dest.visible = false; scene.add(dest);
    TR.list.push({ torch, dest, back: 0.25 + 0.3 * Math.ceil(slots.length / 3), o, g, ring, figs, ns, boats, head: 0, arrow: am, N, st: null, x: 0, z: 0, s: 1, rad: 1, bx: 0, bz: -1, scr: { x: 0, y: 0, ppu: 1 }, side: o.side, shown: false });
  }
  buildFx(scene);
}

const ENEMY = (a, b) => a !== 'jing' && b !== 'jing' && (a === 'cao') !== (b === 'cao');
const _p = { x: 0, y: 0, ppu: 1 }, _q = { x: 0, z: 0, dx: 0, dz: 0 };
// 船上的站位（沿船身方向）：主将居中，小兵分列船头船尾和随行的船
const BSLOT = [[0.95, 0], [-1.05, 0.1], [0.3, -0.1], [-0.5, 0]], BOFF = [[0, 0], [-3.6, 1.5], [-3.4, -1.7]];

export function updateTroops(t, snap, hideAt) {
  const c = C.cur, wide = sst(230, 560, c.d), minPx = lerp(44, 20, sst(150, 560, c.d)), hotPx = lerp(44, 31, sst(150, 560, c.d)), F = focusAt(t), night = AT.k.night, tilt = clamp((c.p - 0.26) * 0.72, 0, 0.6);
  const act = [], cities = TER.cities;
  for (const T of TR.list) {
    const st = T.st = tokenAt(T.o, t);
    let vis = st.vis;
    if (hideAt && Math.hypot(st.x - hideAt.x, st.z - hideAt.z) < 30) vis = 0;
    T.shown = vis > 0.02; T.g.visible = T.shown; T.arrow.visible = false; T.dest.visible = false;
    if (!T.shown) continue;
    T.vis = vis;
    project(st.x, 0.5, st.z, _p);
    T.hot = st.moving || F.toks.has(T.o.id); // 正在讲的部队在大地图上画大一些，一眼找得到
    const hk = snap ? (T.hot ? 1 : 0) : lerp(T.hk || 0, T.hot ? 1 : 0, 0.08); T.hk = hk;
    T.s = Math.max(2.3, Math.max(minPx, lerp(minPx, hotPx, hk)) / (1.75 * _p.ppu)) * (0.6 + 0.4 * vis);
    const ns = T.cur = Math.min(T.ns, NS[st.size] ?? T.ns); // 兵力变了（如溃败后只剩少数骑兵）小兵跟着减
    const afloat = T.afloat = !!st.boat && T.boats.length > 0;
    T.nb = afloat ? Math.min(T.boats.length, st.size >= 4 ? 3 : st.size >= 2 ? 2 : 1) : 0;
    T.rad = afloat ? T.s * (T.nb > 1 ? 2.55 : T.o.size === 0 ? 1.25 : 1.75) : T.s * (0.85 + 0.42 * Math.sqrt(ns + (T.figs[1] && T.figs[1].lead ? 1 : 0)));
    T.x = st.x; T.z = st.z; T.home = null;
    const pl = st.place && S.P[st.place];
    if (!st.moving && pl && !pl.offmap && !pl.hidden) {
      const dir = st.near ? (pl.camp === 's' ? 'n' : pl.camp === 'n' ? 's' : pl.camp) : pl.camp || 's'; T.home = st.place + dir;
      const off = dir === 'n' || dir === 's' ? T.rad * 0.85 + 1.4 : T.rad + 2.2;
      if (dir === 'n') T.z -= off; else if (dir === 's') T.z += off; else if (dir === 'w') T.x -= off; else T.x += off;
    }
    act.push(T);
  }
  // 同驻一地的排成一行
  const rows = {};
  for (const T of act) if (T.home) (rows[T.home] ||= []).push(T);
  for (const k in rows) { const r = rows[k]; if (r.length < 2) continue; let w = 0; for (const T of r) w += T.rad * 1.75; let x = -w / 2; for (const T of r) { T.x += x + T.rad * 0.875; x += T.rad * 1.75; } }
  // 互相让开（行船中的不被挤上岸：只推动停着的一方）
  for (let it = 0; it < 6; it++) {
    for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) {
      const A = act[i], B = act[j]; let dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz); const need = (A.rad + B.rad) * 0.86;
      if (d >= need) continue;
      if (d < 0.01) { dx = 1; dz = 0.2; d = 1.02; }
      const push = (need - d) / 2 / d; A.x -= dx * push; A.z -= dz * push; B.x += dx * push; B.z += dz * push;
    }
    // 不压住城池
    for (const T of act) for (const c of cities) {
      let dx = T.x - c.p.x, dz = T.z - c.p.z; const d = Math.hypot(dx, dz), need = (c.s || 1.3) * 1.25 + T.rad * 0.8;
      if (d >= need) continue; if (d < 0.01) { dx = 0; dz = 1; }
      const l = Math.hypot(dx, dz); T.x += dx / l * (need - d); T.z += dz / l * (need - d);
    }
  }
  for (const T of act) {
    const st = T.st, s = T.s;
    // 交战判定：与敌相距两个身位
    let foe = null, fd = 1e9;
    for (const B of act) if (B !== T && ENEMY(st.side, B.st.side)) { const d = Math.hypot(B.x - T.x, B.z - T.z); if (d < (T.rad + B.rad) * 1.15 && d < fd) { fd = d; foe = B; } }
    // 朝向按镜头坐标算：镜头转了，人物仍然侧身亮相、不背对镜头
    const H = C.cur.h || 0, hc = Math.cos(H), hs = Math.sin(H), rel = (x, z) => [x * hc - z * hs, x * hs + z * hc], wor = (x, z) => [x * hc + z * hs, -x * hs + z * hc];
    let yaw = 0, mode = 'idle', bx = 0, bz = -1;
    if (st.moving) {
      const [rx, rz] = rel(st.dx, st.dz), a = Math.atan2(rx, rz); yaw = clamp(Math.abs(a), 0, 1.2) * (rx >= 0 ? 1 : -1);
      mode = st.mv.rout ? 'run' : st.mv.fast ? 'run' : 'walk';
      const l = Math.hypot(rx, rz) || 1; bx = -rx / l; bz = -rz / l; if (bz > 0) bz *= -0.3; if (Math.abs(bx) < 0.3 && bz > -0.5) bz = -1; [bx, bz] = wor(bx, bz);
    } else if (foe) {
      const [rx, rz] = rel(foe.x - T.x, foe.z - T.z), a = Math.atan2(rx, rz); yaw = clamp(Math.abs(a), 0.5, 1.13) * (rx >= 0 ? 1 : -1); mode = 'fight';
      [bx, bz] = wor(rx >= 0 ? -0.8 : 0.8, -0.6);
    }
    const k = snap ? 1 : 0.12; T.bx = lerp(T.bx, bx, k); T.bz = lerp(T.bz, bz, k); T.yaw = snap ? yaw : lerp(T.yaw || 0, yaw, 0.18);
    const bl = Math.hypot(T.bx, T.bz) || 1, ux = T.bx / bl, uz = T.bz / bl, gy = groundY(T.x, T.z);
    T.gy = gy; T.mode = mode; T.foe = foe;
    T.g.position.set(T.x, gy, T.z);
    T.ring.scale.setScalar(T.rad); T.ring.position.y = 0.2; T.ring.material.uniforms.a.value = T.vis;
    if (T.side !== st.side) { T.side = st.side; T.ring.material.uniforms.c.value.set(SIDE[st.side]); }
    const turned = st.side !== T.o.side;
    // 船头朝行进方向；停泊时船头朝敌，否则保持原向
    if (T.afloat) {
      let hd = T.head;
      if (st.moving) hd = Math.atan2(-st.dz, st.dx); else if (foe) hd = Math.atan2(-(foe.z - T.z), foe.x - T.x); else if (st.mv && snap) { pathAt(st.mv, 1, _q); hd = Math.atan2(-_q.dz, _q.dx); }
      let dh = hd - T.head; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI; T.head = snap ? hd : T.head + dh * 0.1;
    }
    const ch = Math.cos(T.head), sh = Math.sin(T.head), bs = s * 0.92;
    T.boats.forEach((bt, i) => {
      const on = T.afloat && i < T.nb, b = bt.alt && turned ? bt.alt : bt; bt.visible = on && b === bt; if (bt.alt) bt.alt.visible = on && b !== bt;
      if (!on) return;
      const ox = BOFF[i][0] * bs * 0.62, oz = BOFF[i][1] * bs * 0.62, sc = i ? 0.74 : 1;
      b.position.set(ox * ch + oz * sh, 0.25 + 0.06 * s * Math.sin(t * 1.7 + i * 2 + T.o.idx), -ox * sh + oz * ch);
      b.rotation.set(0.03 * Math.sin(t * 1.3 + i), T.head, 0.025 * Math.sin(t * 1.9 + i * 1.3)); b.scale.setScalar(bs * sc * 0.9);
    });
    let bi = 0;
    for (const f0 of T.figs) {
      let f = f0; const gone = !f0.lead && (f0.si >= T.cur || (T.afloat && (f0.si >= 2 + (T.nb - 1) * 2 || (f0.sp && f0.sp.wp === 'canopy'))));
      if (f0.alt) { const u = turned; f0.fig.visible = !u && !gone; f0.alt.fig.visible = u && !gone; if (u) f = f0.alt; } else f0.fig.visible = !gone;
      if (gone) continue;
      const sl = f.slot, fs = s * f.sc;
      if (T.afloat) {
        // 站在船上
        let lx, lz, by = 0.52;
        if (f.lead) { lx = T.figs[1] && T.figs[1].lead ? (f.li ? -0.75 : 0.45) : 0.15; lz = 0; bi = 0; }
        else { const q = f0.si; const boat = q < 2 ? 0 : 1 + Math.floor((q - 2) / 2), bsl = q < 2 ? (q ? [-1.25, 0] : [1.2, 0]) : [(q % 2 ? -0.6 : 0.6), 0]; lx = BOFF[boat][0] * 0.62 + bsl[0] * (boat ? 0.74 : 1); lz = BOFF[boat][1] * 0.62; by = boat ? 0.4 : 0.52; }
        lx *= bs * 0.9; lz *= bs * 0.9;
        f.fig.position.set(lx * ch + lz * sh, by * bs * 0.9 + 0.25 + 0.06 * s * Math.sin(t * 1.7 + T.o.idx), -lx * sh + lz * ch + (f.lead ? 0.05 * s : 0));
        f.fig.scale.setScalar(fs * (f.lead ? 0.92 : 0.9)); f.fig.rotation.y = T.yaw * 0.6; f.tilt = tilt;
        if (f.mount) { f.mount.g.visible = false; f.unmounted = true; }
        pose(f, mode === 'fight' ? (f.lead && !f.sp.wp ? 'point' : 'fight') : 'idle', t, f.ph || 0);
        continue;
      }
      if (f.mount) { f.mount.g.visible = true; f.unmounted = false; }
      const sb = sl[1] - T.back;
      f.fig.position.set((sb * ux - sl[0] * uz) * s, 0, (sb * uz + sl[0] * ux) * s + (f.lead ? 0.2 * s : 0));
      f.fig.scale.setScalar(fs); f.fig.rotation.y = T.yaw + H; f.tilt = tilt;
      const ph = f.ph || 0;
      if (f.mount) { poseHorse(f.mount, mode === 'run' ? 'gallop' : mode === 'walk' ? 'walk' : 'stand', t, ph); pose(f, mode === 'fight' ? 'ridefight' : 'ride', t, ph); }
      else pose(f, mode === 'fight' ? (f.lead && !f.sp.wp ? 'point' : 'fight') : mode, t, ph);
      if (f.sp.wp === 'flag' || f.sp.wp === 'canopy') f.wp.rotation.y = (f.sp.wp === 'flag' ? 0.32 : 0.08) * Math.sin(t * 2.6 + ph) + (mode === 'run' ? 0.25 : 0); // 旗子随风摆
    }
    project(T.x, gy, T.z, T.scr);
    // 行军箭头
    const e = st.mv;
    // 夜里：举火把，地上映出一圈暖光
    const tk = night > 0.5 && T.vis > 0.5 && !st.boat; T.torch.visible = tk;
    if (tk) { T.torch.position.set(-0.55 * s, 0, 0.35 * s); T.torch.scale.setScalar(s * 0.62); T.torch.rotation.x = -tilt; T.torch.userData.fl.userData.upd(t + T.o.idx, 1); }
    if (night > 0.03) addGlow(T.x, gy, T.z, T.rad * 1.7, 0.8 * T.vis);
    // 箭头留到这一拍讲完再淡出，读字幕慢的人也看得到“从哪到哪”
    const keep = e ? Math.max(e.hold - e.t1, 1.6) : 0;
    if (e && e.len > 14 && (st.moving || st.since < keep)) drawArrow(T, e, st.u, st.moving ? 1 : clamp((keep - st.since) / 0.9, 0, 1));
    if (e && st.moving && e.len > 14) { // 目的地落点圈：一圈圈往里收
      const d = T.dest, u = (t * 0.9) % 1, r = Math.max(2.2, T.rad * 0.9) * (1.5 - 0.6 * u);
      d.visible = true; d.position.set(e.x, groundY(e.x, e.z) + 0.25, e.z); d.scale.setScalar(r); d.material.uniforms.a.value = 0.75 * Math.sin(u * Math.PI) * sst(0, 0.1, st.u) * (1 - sst(0.85, 1, st.u)); d.material.uniforms.c.value.set(SIDE[st.side]);
    }
  }
  updateFx(t, hideAt, wide);
  return act;
}

function drawArrow(T, e, u, alpha) {
  const P = T.arrow.geometry.attributes.position, N = T.N, w = Math.max(1.1, T.s * 0.42) * (e.len < 30 ? 0.7 : 1) * (0.62 + 0.13 * Math.min(5, T.st.size || 2)), a = P.array; let k = 0; // 箭头粗细跟兵力走：大军粗，偏师细
  const tipLen = Math.min(0.5, w * 2.6 / e.len), ue = Math.max(0.001, u - tipLen * 0.3), ub = ue - tipLen > 0 ? ue - tipLen : ue * 0.5;
  let prev = null;
  const side = v => { pathAt(e, v, _q); const l = Math.hypot(_q.dx, _q.dz) || 1; return [_q.x, _q.z, -_q.dz / l, _q.dx / l]; };
  for (let i = 0; i <= N; i++) {
    const v = ub * i / N, [x, z, nx, nz] = side(v), ww = w * (0.35 + 0.65 * i / N) * 0.5, y = groundY(x, z) + 0.3;
    const cur = [x - nx * ww, y, z - nz * ww, x + nx * ww, y, z + nz * ww];
    if (prev && !(e.night && (i % 4 >= 2))) { a.set([prev[0], prev[1], prev[2], prev[3], prev[4], prev[5], cur[0], cur[1], cur[2], prev[3], prev[4], prev[5], cur[3], cur[4], cur[5], cur[0], cur[1], cur[2]], k); k += 18; }
    prev = cur;
  }
  const [x, z, nx, nz] = side(ub), y = groundY(x, z) + 0.3; pathAt(e, ue, _q);
  a.set([x - nx * w, y, z - nz * w, x + nx * w, y, z + nz * w, _q.x, groundY(_q.x, _q.z) + 0.3, _q.z], k); k += 9;
  P.needsUpdate = true; T.arrow.geometry.setDrawRange(0, k / 3); T.arrow.visible = true;
  T.arrow.material.uniforms.a.value = 0.44 * alpha; T.arrow.material.uniforms.c.value.set(SIDE[T.st.side]);
}

// ───── 烟尘、火光、箭雨 ─────
const fireMats = [0xff4a1a, 0xff9a1e, 0xffe070].map(c => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }));
const flameGeo = new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0);
export function makeFlame(n = 3, spread = 0.5) {
  const g = new THREE.Group(), parts = [];
  for (let i = 0; i < n; i++) for (let l = 0; l < 3; l++) {
    const m = new THREE.Mesh(flameGeo, fireMats[l]); const a = i * 2.4, r = i ? spread : 0;
    m.position.set(Math.cos(a) * r, 0.02 * l, Math.sin(a) * r * 0.6 + l * 0.2 * (i ? 0.75 : 1)); m.userData = { i, l, w: (0.5 - l * 0.13) * (i ? 0.75 : 1), h: (1.5 - l * 0.38) * (i ? 0.75 : 1) }; g.add(m); parts.push(m);
  }
  g.userData.upd = (t, k = 1) => { g.visible = k > 0.01; for (const m of parts) { const u = m.userData, f = 1 + 0.22 * Math.sin(t * 11 + u.i * 2.1 + u.l) + 0.12 * Math.sin(t * 23 + u.i); m.scale.set(u.w * k * (1 + 0.1 * Math.sin(t * 17 + u.i)), u.h * k * f, u.w * k); m.rotation.z = 0.12 * Math.sin(t * 7 + u.i * 3); } };
  return g;
}
const puffGeo = new THREE.SphereGeometry(1, 8, 6);
const dustMat = new THREE.MeshLambertMaterial({ color: 0xe9e2d0 }), smokeMat = new THREE.MeshLambertMaterial({ color: 0x8f8a84 }), inkMat = new THREE.MeshBasicMaterial({ color: 0x3a3430 });
const arrowGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 4).rotateZ(Math.PI / 2);
function buildFx(scene) {
  for (const f of S.fx) {
    const g = new THREE.Group(); g.position.set(f.x, groundY(f.x, f.z) + 0.2, f.z); g.visible = false; scene.add(g);
    const it = { f, g, parts: [] };
    if (f.type === 'battle') for (let i = 0; i < 7; i++) { const m = new THREE.Mesh(puffGeo, dustMat); g.add(m); it.parts.push(m); }
    else if (f.type === 'fire') { it.flame = makeFlame(f.big ? 6 : 3, f.big ? 1.3 : 0.7); g.add(it.flame); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(puffGeo, smokeMat); g.add(m); it.parts.push(m); } }
    else if (f.type === 'arrows') for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(arrowGeo, inkMat); g.add(m); it.parts.push(m); }
    TR.fx.push(it);
  }
}
function updateFx(t, hideAt, wide) {
  for (const it of TR.fx) {
    const f = it.f; let on = t >= f.t0 && t < f.t1;
    if (on && hideAt && Math.hypot(f.x - hideAt.x, f.z - hideAt.z) < 26) on = false;
    it.g.visible = on; if (!on) continue;
    project(f.x, 0, f.z, _p); const s = Math.max(1.6, 26 / _p.ppu / 1.6), k = sst(0, 0.8, t - f.t0) * (1 - sst(f.t1 - 0.8, f.t1, t));
    it.g.scale.setScalar(s);
    if (f.type === 'battle') it.parts.forEach((m, i) => { const u = (t * 0.6 + i / 7) % 1, a = i * 2.4; m.position.set(Math.cos(a) * (0.8 + u * 1.6), 0.3 + u * 1.3, Math.sin(a) * (0.5 + u) - 0.5); m.scale.setScalar(k * (0.25 + 0.5 * Math.sin(u * Math.PI))); });
    else if (f.type === 'fire') { it.flame.userData.upd(t, k * (f.big ? 1.5 : 1.1)); it.parts.forEach((m, i) => { const u = (t * 0.35 + i / 5) % 1; m.position.set(Math.sin(i * 2 + u * 3) * 0.5 + u * 1.2, 1.4 + u * 3.2, -0.4); m.scale.setScalar(k * (0.25 + u * 0.55) * (1 - u * 0.6)); }); }
    else it.parts.forEach((m, i) => { const u = (t * 0.7 + i / 9) % 1, x = (i % 3 - 1) * 1.2 + (i * 0.37 % 1); m.position.set(x, 1 + Math.sin(u * Math.PI) * 2.2, -3 + u * 5.5); m.rotation.set(0, Math.PI / 2, 0); m.rotation.z = 0; m.rotation.x = 0; m.rotation.y = Math.PI / 2; m.scale.set(1.2 * k, 1, 1); });
  }
}
