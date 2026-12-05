// 战区和近景：每个战场一组建筑、地面细节、军阵剧本、镜头
import * as THREE from 'three';
import { hAt, proj, waterMat } from './world.js';
import * as M from './models.js';
import { Army, Volley, ARMIES } from './army.js';
import { emitter, fireLight } from './fx.js';
let seed = 77; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const PI = Math.PI;
const VC = M.vcMat(), VCflat = M.vcMat({ roughness: 1 });
const rammed = new THREE.MeshStandardMaterial({ map: M.rammedTex(), roughness: .95 });
export const MOVERS = [], VOLLEYS = []; // 每帧更新的物体（麾盖跟随主将、霹雳车摆臂等）

// 地面细节贴片：画田畦、道路、踩踏地，边缘渐隐
function decal(scene, cx, cz, size, draw, N = 2048) {
  const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d');
  const k = N / size; x.save(); x.translate(N / 2, N / 2); x.scale(k, k); draw(x); x.restore();
  const g = x.createRadialGradient(N / 2, N / 2, N * .3, N / 2, N / 2, N * .5); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const geo = new THREE.PlaneGeometry(size, size, 96, 96); geo.rotateX(-PI / 2);
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hAt(cx + p.getX(i), cz + p.getZ(i)) + .6);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.set(cx, 0, cz); m.receiveShadow = true; m.renderOrder = 1; scene.add(m);
}
// 田：一块块条田，垄沟方向各异；村落周边多菜地
function fields(x, x0, z0, x1, z1, avoid) {
  for (let gx = x0; gx < x1; gx += 90 + R() * 70) for (let gz = z0; gz < z1; gz += 70 + R() * 60) {
    const w = 60 + R() * 80, d = 50 + R() * 60; if (avoid(gx + w / 2, gz + d / 2)) continue;
    const tone = R(); x.fillStyle = tone < .35 ? 'rgba(112,118,70,.55)' : tone < .7 ? 'rgba(150,130,84,.5)' : 'rgba(96,84,60,.45)';
    x.fillRect(gx, gz, w - 4, d - 4);
    x.strokeStyle = 'rgba(60,50,35,.22)'; x.lineWidth = 1.2; const hor = R() < .5;
    for (let i = 3; i < (hor ? d : w) - 4; i += 4) { x.beginPath(); if (hor) { x.moveTo(gx, gz + i); x.lineTo(gx + w - 4, gz + i); } else { x.moveTo(gx + i, gz); x.lineTo(gx + i, gz + d - 4); } x.stroke(); }
  }
}
function road(x, pts, w = 8) { x.strokeStyle = 'rgba(190,170,130,.8)'; x.lineWidth = w; x.lineCap = 'round'; x.beginPath(); x.moveTo(...pts[0]); for (const p of pts.slice(1)) x.lineTo(...p); x.stroke(); x.strokeStyle = 'rgba(120,100,70,.35)'; x.lineWidth = 1.5; x.stroke(); }

// 汉代县城：夯土城墙、城门楼、角楼、阙、护城河、里坊民居、官署、市楼
function hanCity(scene, cx, cz, half, o = {}) {
  const y0 = hAt(cx, cz), WH = o.wallH || 9, gap = 14, BOT = 15, TOP = 7.5;
  const walls = [];
  for (const [dx, dz, rot] of [[0, -half, 0], [0, half, 0], [-half, 0, PI / 2], [half, 0, PI / 2]]) {
    for (const s of [-1, 1]) { // 每面墙中间留门
      const len = half - gap / 2, mid = s * (gap / 2 + len / 2);
      const g = M.wallSeg(len + BOT / 2 * (1), WH, BOT, TOP); const m = new THREE.Mesh(g, rammed);
      m.rotation.y = rot + PI / 2; m.position.set(cx + dx + (rot ? 0 : mid), y0, cz + dz + (rot ? mid : 0)); m.castShadow = m.receiveShadow = true; scene.add(m); walls.push(m);
    }
  }
  // 女墙（雉堞）
  const mer = []; for (let i = -half; i <= half; i += 3.2) for (const [x, z, r] of [[i, -half - TOP / 2 + .4, 0], [i, half + TOP / 2 - .4, 0], [-half - TOP / 2 + .4, i, PI / 2], [half + TOP / 2 - .4, i, PI / 2]]) if (Math.abs(i) > gap) mer.push([cx + x, y0 + WH, cz + z, r]);
  scene.add(M.instances(M.box(1.8, 1.5, .7, 0, .75, 0, '#8e7a5c'), VC, mer));
  // 城门楼（跨门道）和角楼
  const gate = M.tower(20, 11, 2, 4.2, M.COL.tile, M.COL.wood), corner = M.tower(10, 10, 2, 3.6);
  const gates = [[0, -half, 0], [0, half, 0], [-half, 0, PI / 2], [half, 0, PI / 2]].map(([x, z, r]) => [cx + x, y0 + WH, cz + z, r]);
  scene.add(M.instances(gate, VC, gates));
  scene.add(M.instances(M.box(gap + 6, WH, BOT, 0, WH / 2, 0, '#8a7458'), VC, gates.map(g => [g[0], y0, g[2], g[3]]).map(g => g))); // 门道两侧墩台（门洞开在下面，简化为门楼下的墩台留出门洞）
  scene.add(M.instances(M.box(gap - 2, WH - 4, BOT + 1, 0, (WH - 4) / 2, 0, '#2a2018'), VC, gates.map(g => [g[0], y0, g[2], g[3]]))); // 门洞暗面
  scene.add(M.instances(corner, VC, [[-half, -half], [half, -half], [-half, half], [half, half]].map(([x, z]) => [cx + x, y0 + WH, cz + z, 0])));
  // 南门外双阙
  scene.add(M.instances(M.que(), VC, [[cx - 22, y0, cz + half + 34, 0], [cx + 22, y0, cz + half + 34, PI]]));
  // 护城河
  const mw = 16, md = 34;
  for (const [x, z, w, d] of [[0, -half - md, 2 * half + 2 * md + mw, mw], [0, half + md, 2 * half + 2 * md + mw, mw], [-half - md, 0, mw, 2 * half + 2 * md], [half + md, 0, mw, 2 * half + 2 * md]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, .6, d), waterMat); m.position.set(cx + x, y0 + .3, cz + z); m.receiveShadow = true; scene.add(m);
  }
  // 吊桥（木桥）
  scene.add(M.instances(M.box(10, .8, mw + 8, 0, .8, 0, M.COL.wood), VC, [[cx, y0, cz - half - md, 0], [cx, y0, cz + half + md, 0], [cx - half - md, y0, cz, PI / 2], [cx + half + md, y0, cz, PI / 2]]));
  // 里坊民居：十字大街，街区里成排的院落
  const H = [], Hr = [], Tr = [];
  const variants = [M.house(9, 6, 3.4), M.house(12, 7, 3.8), M.house(7, 5, 3.0, '#bfb29a'), M.house(10, 6, 3.4, '#c8bca4', '#4a4440')];
  const vItems = variants.map(() => []);
  for (let x = -half + 20; x < half - 20; x += 15) for (let z = -half + 20; z < half - 20; z += 13) {
    if (Math.abs(x) < 14 || Math.abs(z) < 14) continue; // 大街
    if (x > -90 && x < 60 && z < -60 && z > -190) continue; // 官署
    if (x > 70 && x < 150 && z > 60 && z < 140) continue; // 市
    if (R() < .12) { Tr.push([cx + x + (R() - .5) * 6, y0, cz + z + (R() - .5) * 6, R() * 6, .8 + R() * .5]); continue; }
    const v = Math.floor(R() * variants.length); vItems[v].push([cx + x + (R() - .5) * 2, y0, cz + z, (Math.floor(R() * 2)) * PI / 2 + (R() - .5) * .05]);
  }
  variants.forEach((g, i) => scene.add(M.instances(g, VC, vItems[i])));
  // 官署：围墙院落，正堂二层
  const gs = [M.box(150, 3.2, 2, 0, 1.6, -65, M.COL.plaster), M.box(150, 3.2, 2, 0, 1.6, 65, M.COL.plaster), M.box(2, 3.2, 130, -75, 1.6, 0, M.COL.plaster), M.box(2, 3.2, 130, 75, 1.6, 0, M.COL.plaster), M.tower(36, 18, 2, 5, M.COL.tile, M.COL.plaster).translate(0, .8, -15), M.box(40, 1.6, 22, 0, .8, -15, M.COL.earth), M.house(24, 10, 4.5).translate(-40, 0, 30), M.house(24, 10, 4.5).translate(40, 0, 30), M.tower(8, 8, 1, 3.6).translate(0, 0, 63)];
  scene.add(M.instances(M.merge(gs), VC, [[cx - 15, y0, cz - 125, 0]]));
  // 市楼
  scene.add(M.instances(M.merge([M.tower(10, 10, 3, 4), ...[-30, -15, 15, 30].map(z => M.house(22, 6, 3.2).translate(0, 0, z * 1.1).rotateY(PI / 2))]), VC, [[cx + 110, y0, cz + 100, 0]]));
  scene.add(M.instances(M.tree(), VC, Tr));
  return { y0, half, WH };
}
// 营寨：木栅、营门、帐篷成列、望楼、鹿角、篝火
function camp(scene, cx, cz, w, d, yaw, side, o = {}) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), L = (x, z) => [cx + x * cs + z * sn, cz - x * sn + z * cs];
  const st = [], ab = [], tn = [], tw = [], fires = [], flags = [];
  for (let i = -w / 2; i <= w / 2; i += 1.4) for (const z of [-d / 2, d / 2]) { if (z < 0 && Math.abs(i) < 12) continue; const [x, zz] = L(i, z); st.push([x, hAt(x, zz), zz, yaw + R() * .3]); }
  for (let i = -d / 2; i <= d / 2; i += 1.4) for (const x of [-w / 2, w / 2]) { const [xx, z] = L(x, i); st.push([xx, hAt(xx, z), z, R()]); }
  for (let i = -w / 2; i <= w / 2; i += 3) { if (Math.abs(i) < 16) continue; const [x, z] = L(i, -d / 2 - 8); ab.push([x, hAt(x, z), z, yaw]); }
  for (let x = -w / 2 + 12; x < w / 2 - 10; x += 9) for (let z = -d / 2 + 14; z < d / 2 - 8; z += 11) { if (Math.abs(x) < 10) continue; if (R() < .08) { const [a, b] = L(x, z); fires.push([a, hAt(a, b), b]); continue; } const [a, b] = L(x + (R() - .5), z); tn.push([a, hAt(a, b), b, yaw + PI / 2]); }
  for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [-14, -d / 2], [14, -d / 2]]) { const [a, b] = L(x, z); tw.push([a, hAt(a, b), b, yaw]); }
  scene.add(M.instances(M.stake(), VC, st)); scene.add(M.instances(M.abatis(), VC, ab));
  scene.add(M.instances(M.tent(4, 5, 2.6, side === 'yuan' ? '#a89470' : '#9a8a74'), VCflat, tn));
  scene.add(M.instances(M.earthTower(o.towerH || 9), VC, tw));
  for (const [x, z] of [[-10, -d / 2 - 3], [10, -d / 2 - 3], [0, 0]]) { const [a, b] = L(x, z), f = M.jing(side, 8); f.position.set(a, hAt(a, b), b); f.rotation.y = yaw; scene.add(f); flags.push(f); }
  if (fires.length) { emitter(scene, fires.map(f => [f[0], f[1] + .5, f[2], -100]), { kind: 'fire', per: 6, h: 2.5, r: .8, size: 1.4, life: .9 }); emitter(scene, fires.map(f => [f[0], f[1] + 2, f[2], -100]), { kind: 'smoke', per: 5, h: 22, r: 4, size: 6, life: 7 }); }
  return { L };
}
function scatterTrees(scene, cx, cz, r, n, avoid) {
  const T = []; for (let i = 0; i < n; i++) { const a = R() * PI * 2, d = R() * r, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (avoid(x - cx, z - cz)) continue; T.push([x, hAt(x, z), z, R() * 6, .7 + R() * .7]); }
  scene.add(M.instances(M.tree(), VC, T));
}
function hamlet(scene, cx, cz, n) { const I = []; for (let i = 0; i < n; i++) { const x = cx + (R() - .5) * 70, z = cz + (R() - .5) * 60; I.push([x, hAt(x, z), z, Math.floor(R() * 2) * PI / 2]); } scene.add(M.instances(M.house(8, 5.5, 3), VC, I)); scatterTrees(scene, cx, cz, 60, 25, () => false); }

// 跟随主将的麾盖、鼓车
function followGroup(scene, army, obj, off, fallT) {
  scene.add(obj); MOVERS.push(t => {
    const [x, z, yaw] = army.center(Math.min(t, fallT ?? Infinity)); const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const px = x + off[0] * cs + off[1] * sn, pz = z - off[0] * sn + off[1] * cs; obj.position.set(px, hAt(px, pz), pz); obj.rotation.set(0, yaw, 0);
    if (fallT != null && obj.userData.gai) { const u = Math.min(1, Math.max(0, (t - fallT) / 1.3)); obj.userData.gai.rotation.z = u * u * 1.45; }
    obj.visible = army.mesh.visible || (fallT != null && t > fallT);
  });
}
const geos = {};
const G = (k, f) => geos[k] || (geos[k] = f());

// ================== 白马 ==================
// 关羽传：“羽望見良麾蓋，策馬刺良於萬眾之中，斬其首還”。武帝纪：“未至十餘里，良大驚，來逆戰”。
// 曹军从西面（延津方向）兼行而来，颜良率部向西迎战。
export function baima(scene, P, A) {
  const [ox, oz] = proj(P.baima.lon, P.baima.lat), L = (x, z) => [ox + x, oz + z];
  const S = A('baima_siege', 24), Rl = A('baima_relief', 30), R2 = A('baima_relief', 44), END = A('yanjin', 0);
  const half = 230;
  decal(scene, ox, oz, 7000, x => {
    x.fillStyle = 'rgba(150,132,96,.25)'; x.fillRect(-3500, -3500, 7000, 7000);
    fields(x, -3200, -3000, 3200, 3200, (a, b) => Math.max(Math.abs(a), Math.abs(b)) < half + 260 || (b < -620 && b > -1350 && Math.abs(a) < 900));
    road(x, [[-3400, 40], [-1500, 20], [-half - 60, 0]], 10); road(x, [[0, -half - 60], [0, -1500], [120, -3400]], 10); road(x, [[half + 60, 0], [3400, 120]], 8); road(x, [[0, half + 60], [-200, 3400]], 8);
    // 围城的踩踏地
    const g = x.createRadialGradient(0, 0, half + 40, 0, 0, half + 520); g.addColorStop(0, 'rgba(92,74,52,.65)'); g.addColorStop(1, 'rgba(92,74,52,0)'); x.fillStyle = g; x.fillRect(-900, -900, 1800, 1800);
    x.fillStyle = 'rgba(100,84,60,.5)'; x.fillRect(-900, -1350, 1800, 700); // 袁营
  });
  const city = hanCity(scene, ox, oz, half);
  // 袁军大营：城北，背河
  camp(scene, ox - 380, oz - 980, 620, 420, 0, 'yuan'); camp(scene, ox + 380, oz - 980, 620, 420, 0, 'yuan');
  scatterTrees(scene, ox, oz, 3200, 420, (x, z) => Math.max(Math.abs(x), Math.abs(z)) < half + 300 || (z < -600 && z > -1400 && Math.abs(x) < 900));
  for (const [x, z, n] of [[-1500, 900, 14], [1300, 1100, 12], [-2100, -500, 10], [1900, -300, 10], [600, 2200, 12]]) hamlet(scene, ox + x, oz + z, n);
  // 渡口船只（白马津）
  { const [rx, rz] = proj(114.67, 35.632); scene.add(M.instances(M.merge([M.box(4, 1.4, 14, 0, .7, 0, M.COL.wood), M.box(3, 1.5, 4, 0, 2, -3, M.COL.woodD)]), VC, Array.from({ length: 14 }, (_, i) => [rx - 300 + i * 45 + R() * 10, hAt(rx, rz) + 3.5, rz + (R() - .5) * 120, R() * .6 - .3]))); }
  // 攻城器械：云梯车贴北、西、东墙
  scene.add(M.instances(M.ladder(), VC, [[-80, -half - 14, PI], [60, -half - 14, PI], [-150, -half - 14, PI], [-half - 14, -60, PI / 2], [-half - 14, 70, PI / 2], [half + 14, 30, -PI / 2], [140, -half - 14, PI]].map(([x, z, r]) => [ox + x, hAt(ox + x, oz + z), oz + z, r])));
  const yaw = { N: 0, S: PI, E: -PI / 2, W: PI / 2 }; // 朝向：前方 = (sin yaw, cos yaw)
  const mat = VC;
  const ji = s => G('ji' + s, () => M.infantry('ji', s)), dao = s => G('dao' + s, () => M.infantry('dao', s)), nu = s => G('nu' + s, () => M.infantry('nu', s)), rid = s => G('rid' + s, () => M.rider(s));
  const T0 = S - 30;
  // 袁军围城四面
  const press = (st, a, b) => [{ t: T0, ...a, st: 'hold' }, { t: S, ...a, st: 'march' }, { t: S + 10, ...b, st: 'melee' }];
  const siege = [];
  // 北面（大营一侧）：盾刀在前，戟兵居中，弩手在后
  siege.push(new Army(scene, { geo: dao('yuan'), mat, cols: 50, rows: 3, sp: 1.6, kf: press(0, { x: L(0, 0)[0], z: oz - half - 110, yaw: yaw.N }, { x: L(0, 0)[0], z: oz - half - 30, yaw: yaw.N }).concat([{ t: Rl + 15, x: ox, z: oz - half - 30, yaw: yaw.N, st: 'rout', dir: PI }]), cas: [{ t0: S, t1: Rl + 14, frac: .12 }] }));
  siege.push(new Army(scene, { geo: ji('yuan'), mat, cols: 50, rows: 6, sp: 1.6, kf: press(0, { x: ox, z: oz - half - 125, yaw: yaw.N }, { x: ox, z: oz - half - 60, yaw: yaw.N }).concat([{ t: Rl + 15, x: ox, z: oz - half - 60, yaw: yaw.N, st: 'rout', dir: PI }]) }));
  const nuN = new Army(scene, { geo: nu('yuan'), mat, cols: 50, rows: 3, sp: 1.8, kf: [{ t: T0, x: ox, z: oz - half - 150, yaw: yaw.N, st: 'hold' }, { t: Rl + 16, x: ox, z: oz - half - 150, yaw: yaw.N, st: 'rout', dir: PI }] }); siege.push(nuN);
  // 东、南面
  siege.push(new Army(scene, { geo: ji('yuan'), mat, cols: 36, rows: 6, sp: 1.6, kf: press(0, { x: ox + half + 120, z: oz, yaw: yaw.E }, { x: ox + half + 50, z: oz, yaw: yaw.E }).concat([{ t: Rl + 17, x: ox + half + 50, z: oz, yaw: yaw.E, st: 'rout', dir: PI * .8 }]) }));
  siege.push(new Army(scene, { geo: ji('yuan'), mat, cols: 36, rows: 5, sp: 1.6, kf: press(0, { x: ox, z: oz + half + 125, yaw: yaw.S }, { x: ox, z: oz + half + 60, yaw: yaw.S }).concat([{ t: Rl + 18, x: ox, z: oz + half + 60, yaw: yaw.S, st: 'rout', dir: PI * .9 }]) }));
  // 西面：颜良本部。救兵到时转身向西迎战
  const W0 = { x: ox - half - 120, z: oz, yaw: yaw.W }, Wf = { x: ox - half - 50, z: oz, yaw: yaw.W };
  const westF = new Army(scene, { geo: dao('yuan'), mat, cols: 40, rows: 3, sp: 1.6, kf: [...press(0, W0, Wf), { t: Rl + 1, ...Wf, st: 'hold' }, { t: Rl + 3, x: ox - half - 120, z: oz, yaw: -PI / 2, st: 'march' }, { t: Rl + 9, x: ox - 760, z: oz, yaw: -PI / 2, st: 'melee' }, { t: Rl + 13.5, x: ox - 760, z: oz, yaw: -PI / 2, st: 'rout', dir: PI * 1.15 }], cas: [{ t0: Rl + 9, t1: Rl + 15, frac: .4 }] });
  const westJ = new Army(scene, { geo: ji('yuan'), mat, cols: 40, rows: 7, sp: 1.6, kf: [{ t: T0, x: ox - half - 135, z: oz, yaw: yaw.W, st: 'hold' }, { t: Rl + 2, x: ox - half - 135, z: oz, yaw: yaw.W, st: 'hold' }, { t: Rl + 4, x: ox - half - 135, z: oz, yaw: -PI / 2, st: 'march' }, { t: Rl + 10, x: ox - 735, z: oz, yaw: -PI / 2, st: 'melee' }, { t: Rl + 13.8, x: ox - 735, z: oz, yaw: -PI / 2, st: 'rout', dir: PI * 1.2 }], cas: [{ t0: Rl + 10, t1: Rl + 16, frac: .25 }] });
  // 颜良卫队骑兵和颜良本人
  const gx0 = ox - half - 240;
  const guard = new Army(scene, { geo: rid('yuan'), mat, cols: 16, rows: 4, sp: 2.6, rider: true, kf: [{ t: T0, x: gx0, z: oz + 40, yaw: yaw.W, st: 'hold' }, { t: Rl + 1, x: gx0, z: oz + 40, yaw: -PI / 2, st: 'hold' }, { t: Rl + 7, x: ox - 790, z: oz + 30, yaw: -PI / 2, st: 'march' }, { t: Rl + 9, x: ox - 800, z: oz + 30, yaw: -PI / 2, st: 'melee' }, { t: Rl + 12, x: ox - 800, z: oz + 30, yaw: -PI / 2, st: 'rout', dir: PI * 1.1 }], cas: [{ t0: Rl + 9, t1: Rl + 13, frac: .3 }] });
  const liang = new Army(scene, { geo: G('cmdY', () => M.commander('yuan')), mat, cols: 1, rows: 1, sp: 1, rider: true, kf: [{ t: T0, x: gx0 - 10, z: oz - 8, yaw: yaw.W, st: 'hold' }, { t: Rl + 1, x: gx0 - 10, z: oz - 8, yaw: -PI / 2, st: 'hold' }, { t: Rl + 8, x: ox - 790, z: oz - 6, yaw: -PI / 2, st: 'march' }, { t: Rl + 20, x: ox - 790, z: oz - 6, yaw: -PI / 2, st: 'hold' }], cas: [{ t0: Rl + 11.2, t1: Rl + 11.2, frac: 1 }] });
  const hg = M.huiGai('yuan'); followGroup(scene, liang, hg, [6, -4], Rl + 11.4);
  followGroup(scene, liang, new THREE.Mesh(G('guche', M.guChe), VC), [-8, -10]);
  // 城头守军（刘延）
  const wallTop = (x, z, cols, y, kfYaw) => new Army(scene, { geo: nu('cao'), mat, cols, rows: 1, sp: 4.5, yAbs: city.y0 + city.WH, kf: [{ t: T0, x, z, yaw: kfYaw, st: 'hold' }, { t: S + 4, x, z, yaw: kfYaw, st: 'melee' }, { t: Rl + 16, x, z, yaw: kfYaw, st: 'hold' }], cas: [{ t0: S + 4, t1: Rl + 10, frac: .1 }] });
  const def = [wallTop(ox, oz - half - 1, 90, 0, PI), wallTop(ox, oz + half + 1, 90, 0, 0), wallTop(ox - half - 1, oz, 90, 0, -PI / 2), wallTop(ox + half + 1, oz, 90, 0, PI / 2)];
  def[2].kf.forEach(k => k.yaw = -PI / 2); def[3].kf.forEach(k => k.yaw = PI / 2);
  for (const d of def.slice(2)) d.u.forEach(u => { const t = u.lx; u.lx = 0; u.lz = t; }); // 东西墙守军沿南北方向排开
  def[0].kf.forEach(k => k.yaw = PI); def[1].kf.forEach(k => k.yaw = 0);
  // 曹军轻骑：张辽、关羽为先锋
  const cx0 = ox - 2700;
  const cav = new Army(scene, { geo: rid('cao'), mat, cols: 24, rows: 12, sp: 2.4, rider: true, loose: .6, hideBefore: true, kf: [{ t: Rl - 2, x: cx0, z: oz + 10, yaw: PI / 2, st: 'charge' }, { t: Rl + 9, x: ox - 840, z: oz + 10, yaw: PI / 2, st: 'melee' }, { t: Rl + 14, x: ox - 820, z: oz + 10, yaw: PI / 2, st: 'charge' }, { t: Rl + 24, x: ox - 380, z: oz - 120, yaw: PI * .65, st: 'hold' }, { t: R2 + 12, x: ox - 330, z: oz - 60, yaw: PI * .6, st: 'hold' }], cas: [{ t0: Rl + 9, t1: Rl + 14, frac: .06 }] });
  const yu = new Army(scene, { geo: G('cmdC', () => M.commander('cao')), mat, cols: 1, rows: 1, sp: 1, rider: true, hideBefore: true, kf: [{ t: Rl - 2, x: cx0 + 60, z: oz - 4, yaw: PI / 2, st: 'charge' }, { t: Rl + 8, x: ox - 860, z: oz - 6, yaw: PI / 2, st: 'charge' }, { t: Rl + 11, x: ox - 796, z: oz - 6, yaw: PI / 2, st: 'charge' }, { t: Rl + 12, x: ox - 793, z: oz - 6, yaw: PI / 2, st: 'hold' }, { t: Rl + 13, x: ox - 793, z: oz - 6, yaw: -PI / 2, st: 'hold' }, { t: Rl + 18, x: ox - 900, z: oz + 30, yaw: -PI / 2, st: 'march' }, { t: R2 + 12, x: ox - 880, z: oz + 30, yaw: PI / 2, st: 'hold' }] });
  const caoFlags = new Army(scene, { geo: G('cflag', () => M.merge([M.rider('cao'), M.cyl(.04, .04, 6, -.3, 4.5, -.3, M.COL.wood, 4), M.box(.06, 2.4, .7, -.3, 5.6, .1, '#8e2418')])), mat, cols: 5, rows: 1, sp: 14, rider: true, hideBefore: true, kf: cav.kf.map(k => ({ ...k, x: k.x - 30 })) });
  // 尘土：骑兵冲锋扬尘（沿冲锋路线按时间升起）
  const dust = []; for (let i = 0; i < 60; i++) { const u = i / 60, x = cx0 + (ox - 840 - cx0) * u, z = oz + (R() - .5) * 60; dust.push([x, hAt(x, z) + 1, z, Rl - 2 + 11 * u]); }
  emitter(scene, dust, { kind: 'smoke', per: 8, h: 10, r: 25, size: 22, life: 6, dur: 28, color: '#a08c6c' });
  // 箭雨：袁军弩手射城头、守军还射
  const v1 = new Volley(scene, { from: [[ox - 200, oz - half - 150], [ox + 200, oz - half - 150]], to: [[ox - 150, oz - half], [ox + 150, oz - half]], n: 260, t0: S, t1: Rl + 14, h: 35, period: 2.6 });
  const v2 = new Volley(scene, { from: [[ox - 150, oz - half], [ox + 150, oz - half]], to: [[ox - 180, oz - half - 70], [ox + 180, oz - half - 70]], n: 120, t0: S + 2, t1: Rl + 14, h: 22, period: 2.2 });
  VOLLEYS.push(v1, v2);
  // 营火、城内被火箭点燃的几处
  const burn = [[60, -150], [-90, 80], [140, -60]].map(([x, z], i) => [ox + x, city.y0 + 4, oz + z, S + 6 + i * 4]);
  emitter(scene, burn, { kind: 'fire', per: 14, h: 6, r: 4, size: 3, life: 1.2 }); emitter(scene, burn.map(b => [b[0], b[1] + 5, b[2], b[3]]), { kind: 'smoke', per: 10, h: 70, r: 10, size: 20, life: 9 });
  for (const b of burn) fireLight(scene, b[0], b[1] + 8, b[2], b[3], 2e4, 250);
  const armies = { cav, yu, liang, westJ, guard };
  // 镜头（d 距离米，pitch 俯角，yaw 机位方位：机位在目标的 (sin yaw, cos yaw) 方向）
  const shots = [
    { t: S, x: ox, z: oz - 60, d: 2300, pitch: .5, yaw: -.7 },
    { t: S + 6, x: ox - 40, z: oz - half - 40, d: 230, pitch: .3, yaw: .5 },
    { t: S + 13, x: ox + 40, z: oz - half - 70, d: 90, pitch: .14, yaw: -2.6 },
    { t: Rl, x: ox - 1500, z: oz, d: 2900, pitch: .5, yaw: -.35 },
    { t: Rl + 3.5, dyn: 'cav', d: 160, pitch: .2, yaw: -2.2 },
    { t: Rl + 7.5, dyn: 'yu', d: 55, pitch: .16, yaw: -1.4 },
    { t: Rl + 10.6, x: ox - 793, z: oz - 6, d: 38, pitch: .26, yaw: 1.0 },
    { t: Rl + 14.5, x: ox - 640, z: oz - 30, d: 700, pitch: .38, yaw: -.7 },
    { t: R2, x: ox - 300, z: oz, d: 1500, pitch: .48, yaw: -1.0 },
  ];
  const tags = [['yu', '关羽', 'cao'], ['liang', '颜良', 'yuan', Rl + 11.2]];
  return { shots, armies, tags, center: [ox, oz] };
}

// 其余城邑：按规模建汉代城池（许都、邺城较大），四周田地村落
const TOWN = { xu: 420, ye: 460, liyang: 200, yanjin: 130, yangwu: 170, yuanwu: 140, ji: 160, huojia: 140, aocang: 120, xingyang: 200, zhongmu: 150, suanzao: 140, guandu: 0, wuchao: 0, gushi: 0, baima: 0 };
export function towns(scene, P) {
  for (const id in P) {
    if (id.startsWith('_') || P[id].offmap) continue;
    const half = TOWN[id] ?? 140; if (!half) continue;
    const [x, z] = proj(P[id].lon, P[id].lat);
    decal(scene, x, z, half * 14, c => { c.fillStyle = 'rgba(150,132,96,.2)'; c.fillRect(-half * 7, -half * 7, half * 14, half * 14); fields(c, -half * 6, -half * 6, half * 6, half * 6, (a, b) => Math.max(Math.abs(a), Math.abs(b)) < half + 90); for (const [a, b] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) road(c, [[a * (half + 50), b * (half + 50)], [a * half * 7, b * half * 7]], 8); }, 1024);
    hanCity(scene, x, z, half);
    scatterTrees(scene, x, z, half * 6, 160, (a, b) => Math.max(Math.abs(a), Math.abs(b)) < half + 80);
    for (let k = 0; k < 4; k++) { const a = R() * PI * 2, d = half * (2.5 + R() * 3); hamlet(scene, x + Math.cos(a) * d, z + Math.sin(a) * d, 8 + Math.floor(R() * 6)); }
  }
}
