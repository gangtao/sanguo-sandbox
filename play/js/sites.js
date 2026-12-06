// 战区和近景：每个战场一组建筑、地面细节、军阵剧本、镜头
import * as THREE from 'three';
import { hAt, proj, waterMat, BUMPS } from './world.js';
import * as M from './models.js';
import { Army, Volley, ARMIES } from './army.js';
import { emitter, fireLight, flames, FXT as FXT_ } from './fx.js';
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
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hAt(cx + p.getX(i), cz + p.getZ(i)) + .35);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 1 }));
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
// 共享的营地小件（几何体只建一次）
const CK = {};
const ck = (k, f) => CK[k] || (CK[k] = f());
function camp(scene, cx, cz, w, d, yaw, side, o = {}) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), L = (x, z) => [cx + x * cs + z * sn, cz - x * sn + z * cs];
  const at = (x, z, r = 0, sc = 1) => { const [a, b] = L(x, z); return [a, hAt(a, b), b, yaw + r, sc]; };
  const st = [], ab = [], tw = [], flags = [], fires = [];
  // 栅栏：木桩略有歪斜、间距不匀
  for (let i = -w / 2; i <= w / 2; i += 1.2 + R() * .5) for (const z of [-d / 2, d / 2]) { if (z < 0 && Math.abs(i) < 12) continue; st.push(at(i, z + (R() - .5) * .6, R() * .4, .85 + R() * .35)); }
  for (let i = -d / 2; i <= d / 2; i += 1.2 + R() * .5) for (const x of [-w / 2, w / 2]) st.push(at(x + (R() - .5) * .6, i, R(), .85 + R() * .35));
  for (let i = -w / 2; i <= w / 2; i += 2.4 + R() * 2) { if (Math.abs(i) < 16) continue; ab.push(at(i, -d / 2 - 7 - R() * 4, (R() - .5) * .5)); }
  for (const [x, z] of [[-w / 2, -d / 2], [w / 2, -d / 2], [-w / 2, d / 2], [w / 2, d / 2], [-14, -d / 2], [14, -d / 2]]) tw.push(at(x, z));
  // 营内：帐篷成簇围着火堆，大小朝向不一；簇与簇之间留出踩出来的路
  const tents = [[], [], []], sit = [], pots = [], horses = [], posts = [], carts = [], sacks = [], racks = [];
  const avenue = (x, z) => Math.abs(x) < 9 || Math.abs(z - d * .12) < 6;
  for (let gx = -w / 2 + 22; gx < w / 2 - 18; gx += 30 + R() * 16) for (let gz = -d / 2 + 26; gz < d / 2 - 20; gz += 28 + R() * 14) {
    const fx = gx + (R() - .5) * 12, fz = gz + (R() - .5) * 10; if (avenue(fx, fz) || (Math.abs(fx) < 30 && fz > d / 2 - 60)) continue;
    const k = R();
    if (k < .07 && fx < -w / 4) { // 马厩：一排拴马桩，马头朝里
      for (let i = 0; i < 10; i++) { horses.push(at(fx - 14 + i * 3, fz - 2.2, PI + (R() - .5) * .5)); horses.push(at(fx - 14 + i * 3 + 1.4, fz + 2.2, (R() - .5) * .5)); posts.push(at(fx - 14 + i * 3, fz)); }
      continue;
    }
    if (k < .13) { // 辎重：车辆、粮袋堆
      for (let i = 0; i < 4; i++) carts.push(at(fx + (i - 1.5) * 3.2, fz + (R() - .5) * 2, PI / 2 + (R() - .5) * .3));
      for (let i = 0; i < 8; i++) sacks.push(at(fx + (R() - .5) * 10, fz + 6 + (R() - .5) * 4, R() * 3, .8 + R() * .5));
      continue;
    }
    const nt = 4 + Math.floor(R() * 5), rr = 7 + R() * 3;
    for (let i = 0; i < nt; i++) { const a = i / nt * PI * 2 + R() * .5, sc = .8 + R() * .5; tents[Math.floor(R() * 3)].push(at(fx + Math.cos(a) * rr, fz + Math.sin(a) * rr, -a + PI / 2 + (R() - .5) * .4, sc)); }
    const [a, b] = L(fx, fz); fires.push([a, hAt(a, b), b]); pots.push(at(fx + .8, fz));
    const ns = 2 + Math.floor(R() * 4); for (let i = 0; i < ns; i++) { const a2 = R() * PI * 2; sit.push(at(fx + Math.cos(a2) * 2.2, fz + Math.sin(a2) * 2.2, -a2 - PI / 2)); }
    if (R() < .4) racks.push(at(fx + rr + 2, fz, R()));
  }
  scene.add(M.instances(ck('stake', M.stake), VC, st)); scene.add(M.instances(ck('abatis', M.abatis), VC, ab));
  const tc = side === 'yuan' ? ['#a89470', '#988560', '#b4a07c'] : ['#9a8a74', '#8a7a64', '#a89880'];
  tents.forEach((T, i) => scene.add(M.instances(ck('tent' + side + i, () => M.tent(4 + i * .8, 5 + i, 2.5 + i * .3, tc[i])), VCflat, T)));
  scene.add(M.instances(ck('sit' + side, () => M.sitter(side)), VC, sit));
  scene.add(M.instances(ck('pot', () => M.merge([M.cyl(.45, .35, .5, 0, .45, 0, '#1e1a16', 8), M.box(.1, .4, .1, -.5, .2, 0, '#2a2018'), M.box(.1, .4, .1, .5, .2, 0, '#2a2018')])), VC, pots));
  scene.add(M.instances(ck('horse', () => M.horseOnly()), VC, horses)); scene.add(M.instances(ck('post', () => M.merge([M.cyl(.08, .1, 1.6, 0, .8, 0, M.COL.woodD, 5), M.box(3, .05, .05, 0, 1.3, 0, '#6a5a40')])), VC, posts));
  scene.add(M.instances(ck('cart', () => M.cart(true)), VC, carts)); scene.add(M.instances(ck('sack', () => M.merge([M.box(1.1, .5, .7, 0, .25, 0, '#b09a70'), M.box(1.0, .45, .65, .2, .72, .1, '#a48e66')])), VC, sacks));
  scene.add(M.instances(ck('rack', () => M.merge([M.box(.08, 1.8, .08, -1, .9, 0, M.COL.wood), M.box(.08, 1.8, .08, 1, .9, 0, M.COL.wood), M.box(2.2, .08, .08, 0, 1.6, 0, M.COL.wood), ...[-.8, -.5, -.2, .1, .4, .7].map(x => M.cyl(.025, .025, 3.4, x, 1.6, .1, '#4a3a28', 3)), ...[-.8, -.2, .4].map(x => M.box(.04, .18, .1, x, 3.3, .1, '#8a8a84'))])), VC, racks));
  scene.add(M.instances(ck('etower' + (o.towerH || 9), () => M.earthTower(o.towerH || 9)), VC, tw));
  // 主帐：营后居中，大帐、麾、鼓
  const big = at(0, d / 2 - 34, 0, 1); scene.add(M.instances(ck('bigtent' + side, () => M.merge([M.tent(10, 14, 4.6, side === 'yuan' ? '#9a7a48' : '#7a3a2a'), M.box(14, .1, 18, 0, .05, 0, '#6a5a40')])), VC, [big]));
  { const [a, b] = L(-8, d / 2 - 26), dr = new THREE.Mesh(ck('drum', M.guChe), VC); dr.position.set(a, hAt(a, b), b); dr.rotation.y = yaw; dr.castShadow = true; scene.add(dr); }
  for (const [x, z, h] of [[-10, -d / 2 - 3, 8], [10, -d / 2 - 3, 8], [7, d / 2 - 28, 11]]) { const [a, b] = L(x, z), f = M.jing(side, h); f.position.set(a, hAt(a, b), b); f.rotation.y = yaw; scene.add(f); flags.push(f); }
  // 地面：营内踩秃的土地和大路（深浅不一的土色）
  { const g = new THREE.PlaneGeometry(w, d, 1, 1).rotateX(-PI / 2), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: side === 'yuan' ? '#8a7454' : '#80694c', roughness: 1, transparent: true, opacity: .55, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false })); m.position.set(cx, hAt(cx, cz) + .15, cz); m.rotation.y = yaw; m.receiveShadow = true; scene.add(m);
    for (const [ww, dd, x, z] of [[16, d, 0, 0], [w, 10, 0, d * .12]]) { const m2 = new THREE.Mesh(new THREE.PlaneGeometry(ww, dd).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#a08a66', roughness: 1, transparent: true, opacity: .5, polygonOffset: true, polygonOffsetFactor: -3, depthWrite: false })); const [a, b] = L(x, z); m2.position.set(a, hAt(a, b) + .2, b); m2.rotation.y = yaw; m2.receiveShadow = true; scene.add(m2); } }
  if (fires.length) { emitter(scene, fires.map(f => [f[0], f[1] + .5, f[2], -100]), { kind: 'fire', per: 6, h: 2.5, r: .8, size: 1.4, life: .9 }); emitter(scene, fires.map(f => [f[0], f[1] + 2, f[2], -100]), { kind: 'smoke', per: 4, h: 26, r: 4, size: 7, life: 8 }); }
  return { L };
}
// 战场地貌：草丛、灌木、乱石、树丛、沙丘、芦苇（避开 avoid 返回真的区域）
function groundDetail(scene, cx, cz, r, avoid, o = {}) {
  const grass = [[], []], shrub = [], rock = [], dune = [], reed = [];
  const n = Math.min(16000, Math.round(r * r * 4 * (o.dens ?? .004)));
  for (let i = 0; i < n; i++) { const x = cx + (R() - .5) * 2 * r, z = cz + (R() - .5) * 2 * r; if (avoid(x - cx, z - cz)) continue; grass[i % 2].push([x, hAt(x, z), z, R() * 6, .7 + R() * 1.1]); }
  for (let i = 0; i < n / 10; i++) { const x = cx + (R() - .5) * 2 * r, z = cz + (R() - .5) * 2 * r; if (avoid(x - cx, z - cz)) continue; shrub.push([x, hAt(x, z), z, R() * 6, .6 + R() * 1.2]); }
  for (let i = 0; i < n / 25; i++) { const x = cx + (R() - .5) * 2 * r, z = cz + (R() - .5) * 2 * r; if (avoid(x - cx, z - cz)) continue; rock.push([x, hAt(x, z), z, R() * 6, .5 + R() * 1.4]); }
  for (let k = 0; k < (o.groves ?? 10); k++) { const gx = cx + (R() - .5) * 1.8 * r, gz = cz + (R() - .5) * 1.8 * r; if (avoid(gx - cx, gz - cz)) continue; scatterTrees(scene, gx, gz, 30 + R() * 60, 8 + Math.floor(R() * 16), (a, b) => avoid(gx + a - cx, gz + b - cz)); }
  for (let i = 0; i < (o.dunes || 0); i++) { const x = cx + (R() - .5) * 2 * r, z = cz + (R() - .5) * 2 * r; if ([[0, 0], [110, 0], [-110, 0], [0, 110], [0, -110]].some(([a, b]) => avoid(x - cx + a, z - cz + b))) continue; dune.push([x, hAt(x, z) - .5, z, R() * 6, 1]); }
  for (const [x0, z0, x1, z1] of (o.reeds || [])) for (let i = 0; i < 600; i++) { const u = R(), x = lerpN(x0, x1, u) + (R() - .5) * 40, z = lerpN(z0, z1, u) + (R() - .5) * 40; reed.push([x, hAt(x, z), z, R() * 6, .7 + R() * .6]); }
  scene.add(M.instances(ck('grass0', () => M.merge([M.cone(.18, .7, 0, .35, 0, '#6a6a3a', 4), M.cone(.14, .55, .15, .27, .1, '#7a7444', 4), M.cone(.14, .6, -.12, .3, -.08, '#5e6034', 4)])), VCflat, grass[0], false));
  scene.add(M.instances(ck('grass1', () => M.merge([M.cone(.2, .5, 0, .25, 0, '#8a7c4c', 4), M.cone(.16, .45, .18, .22, -.06, '#9a8a58', 4)])), VCflat, grass[1], false));
  scene.add(M.instances(ck('shrub', () => M.merge([M.paint(new THREE.IcosahedronGeometry(.9, 0).scale(1, .65, 1).translate(0, .5, 0), '#4e5430'), M.paint(new THREE.IcosahedronGeometry(.6, 0).scale(1, .7, 1).translate(.6, .4, .3), '#5e5e36')])), VC, shrub));
  scene.add(M.instances(ck('rock', () => M.paint(new THREE.DodecahedronGeometry(.5, 0).scale(1.3, .6, 1).translate(0, .15, 0), '#7a7064')), VC, rock));
  for (const D of dune) { const g = ck('dune', () => M.paint(new THREE.SphereGeometry(1, 16, 8, 0, PI * 2, 0, PI / 2), '#b8a47c')); const m = new THREE.Mesh(g, VCflat); m.position.set(D[0], D[1], D[2]); m.scale.set(30 + R() * 60, 3 + R() * 6, 18 + R() * 30); m.rotation.y = D[3]; m.receiveShadow = true; scene.add(m); }
  scene.add(M.instances(ck('reed', () => M.merge([M.cyl(.02, .03, 2.4, 0, 1.2, 0, '#8a8450', 3), M.cyl(.02, .03, 2.0, .2, 1.0, .1, '#7a7a46', 3), M.cyl(.02, .03, 2.2, -.15, 1.1, .12, '#9a8e58', 3), M.cone(.06, .4, 0, 2.5, 0, '#6a5034', 4)])), VCflat, reed, false));
}
const lerpN = (a, b, t) => a + (b - a) * t;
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
const sideOf = k => /cao|C$|carry|cflag/.test(k) ? 'cao' : /yuan|Y$/.test(k) ? 'yuan' : /L$|liu/.test(k) ? 'liu' : null;
const G = (k, f) => geos[k] || (geos[k] = Object.assign(f(), { userData: { side: sideOf(k) } }));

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
  groundDetail(scene, ox, oz, 1800, (x, z) => Math.max(Math.abs(x), Math.abs(z)) < half + 60 || (z < -740 && z > -1220 && Math.abs(x) < 720), { dens: .003, groves: 14 });
  groundDetail(scene, ox - 200, oz - 450, 380, (x, z) => Math.max(Math.abs(x + 200), Math.abs(z + 450)) < half + 60 || (z < -290 && Math.abs(x + 200) < 720), { dens: .03, groves: 0 });
  return { shots, armies, tags, center: [ox, oz] };
}

// 其余城邑：按规模建汉代城池（许都、邺城较大），四周田地村落
export const TOWN = { xu: 420, ye: 460, liyang: 200, yanjin: 130, yangwu: 170, yuanwu: 140, ji: 160, huojia: 140, aocang: 120, xingyang: 200, zhongmu: 150, suanzao: 140, guandu: 0, wuchao: 0, gushi: 0, baima: 0 };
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

// 低缓土坡（南阪）
function slope(scene, cx, cz, w, d, h) {
  BUMPS.push((x, z) => { const fx = (x - cx) / (w / 2), fz = (z - cz) / (d / 2); if (Math.abs(fx) >= 1 || Math.abs(fz) >= 1) return 0; return h * Math.pow((1 - fx * fx) * (1 - fz * fz), .8); });
  const g = new THREE.PlaneGeometry(w * 1.05, d * 1.05, 70, 36); g.rotateX(-PI / 2);
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, hAt(cx + p.getX(i), cz + p.getZ(i)) - .3);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#9a8662', roughness: 1 })); m.position.set(cx, 0, cz); m.receiveShadow = m.castShadow = true; scene.add(m);
}

// ================== 延津南阪 ==================
// 武帝纪：“公勒兵駐營南阪下，使登壘望之……乃令騎解鞍放馬。是時，白馬輜重就道……紹騎將文醜與劉備將五六千騎前後至……或分趣輜重。公曰：可矣。乃皆上馬。時騎不滿六百，遂縱兵擊，大破之，斬醜。”
export function yanjin(scene, P, A) {
  const [ox0, oz0] = proj(P.yanjin.lon, P.yanjin.lat), ox = ox0, oz = oz0 + 2600; // 南阪在延津城南
  const T18 = A('yanjin', 18), T28 = A('yanjin', 28), T38 = A('yanjin', 38), T46 = A('yanjin', 46), T54 = A('yanjin', 54);
  const sy = slope(scene, ox, oz + 120, 1300, 520, 22);
  decal(scene, ox, oz, 6000, x => { fields(x, -2800, -2600, 2800, 2800, (a, b) => Math.abs(b - 60) < 330 && Math.abs(a) < 700); road(x, [[2900, -150], [800, -90], [0, -60], [-2900, -20]], 9); road(x, [[0, -2900], [0, -60]], 8); });
  // 曹营：坡上小营
  camp(scene, ox, oz + 170, 260, 150, PI, 'cao', { towerH: 8 });
  scatterTrees(scene, ox, oz, 2600, 220, (x, z) => Math.abs(z - 120) < 320 && Math.abs(x) < 700 || Math.abs(z + 60) < 25);
  hamlet(scene, ox + 1400, oz + 900, 10); hamlet(scene, ox - 1600, oz - 900, 9);
  const mat = VC;
  // 卸鞍放马：坡下散放的马和站着的骑士
  const hk = [{ t: T18 - 40, x: ox - 40, z: oz + 30, yaw: PI, st: 'melee', spread: 2.2 }];
  const horses = new Army(scene, { geo: G('horse0', () => M.horseOnly()), mat, cols: 30, rows: 10, sp: 3.2, loose: 1.4, kf: hk, hideAfter: T38 + 1.5, yAbs: undefined });
  const grooms = new Army(scene, { geo: G('dao' + 'cao', () => M.infantry('dao', 'cao')), mat, cols: 30, rows: 4, sp: 5, loose: 1.4, kf: [{ t: T18 - 40, x: ox - 40, z: oz + 60, yaw: 0, st: 'hold', spread: 1.6 }], hideAfter: T38 + 1.5 });
  horses.update = (orig => function (t) { orig.call(this, t); })(horses.update);
  // 上马后的六百骑：从坡下冲向北面散开的袁军骑兵
  const cav = new Army(scene, { geo: G('ridcao', () => M.rider('cao')), mat, cols: 30, rows: 10, sp: 2.6, rider: true, loose: .7, hideBefore: true, kf: [{ t: T38 + 1.5, x: ox - 40, z: oz + 20, yaw: PI, st: 'hold' }, { t: T46, x: ox - 40, z: oz + 10, yaw: PI, st: 'charge' }, { t: T46 + 6, x: ox + 450, z: oz - 120, yaw: PI / 2, st: 'melee', spread: 1.3 }, { t: T46 + 12, x: ox + 460, z: oz - 330, yaw: PI, st: 'charge' }, { t: T54 + 10, x: ox + 200, z: oz - 1300, yaw: PI, st: 'hold' }], cas: [{ t0: T46 + 6, t1: T46 + 12, frac: .05 }] });
  const cao = new Army(scene, { geo: G('cmdC', () => M.commander('cao')), mat, cols: 1, rows: 1, rider: true, kf: [{ t: T18 - 40, x: ox + 10, z: oz + 160, yaw: PI, st: 'hold' }] });
  followGroup(scene, cao, M.huiGai('cao'), [6, -4]);
  // 白马辎重和百姓：沿大路从东而来，摆在路上作饵
  const carts = []; for (let i = 0; i < 90; i++) { const x = ox + 60 + i * 16 + R() * 4, z = oz - 70 + Math.sin(i * .3) * 6 + (R() - .5) * 4; carts.push([x, hAt(x, z), z, -PI / 2 + (R() - .5) * .2]); }
  scene.add(M.instances(M.cart(), VC, carts)); scene.add(M.instances(M.ox(), VC, carts.map(c => [c[0] - 4.5, c[1], c[2], c[3]])));
  const folk = new Army(scene, { geo: G('civ', () => M.civilian()), mat, cols: 160, rows: 2, sp: 9, loose: 1.5, kf: [{ t: T18 - 40, x: ox + 780, z: oz - 60, yaw: -PI / 2, st: 'hold' }, { t: T38, x: ox + 780, z: oz - 60, yaw: -PI / 2, st: 'hold' }, { t: T38 + 2, x: ox + 780, z: oz - 60, yaw: -PI / 2, st: 'rout', dir: 0 }] });
  folk.u.forEach(u => { const a = u.lx; u.lx = u.lz; u.lz = a; });
  // 袁军骑兵：先到五六百，渐多；一部分散去抢辎重
  const yk = (x0, z0, x1, z1, tArr, loot) => [{ t: T18 - 4, x: x0, z: z0, yaw: 0, st: 'march' }, { t: tArr, x: x1, z: z1, yaw: 0, st: 'hold' }, ...(loot ? [{ t: T38, x: x1, z: z1, yaw: 0, st: 'march' }, { t: T38 + 6, x: loot[0], z: loot[1], yaw: PI / 2, st: 'melee', spread: 2.4 }] : []), { t: T46 + 6, x: loot ? loot[0] : x1, z: loot ? loot[1] : z1, yaw: 0, st: 'melee' }, { t: T46 + 9, x: loot ? loot[0] : x1, z: loot ? loot[1] : z1, yaw: 0, st: 'rout', dir: PI }];
  const yr = G('ridyuan', () => M.rider('yuan'));
  const Y = [
    new Army(scene, { geo: yr, mat, cols: 26, rows: 8, sp: 2.8, rider: true, hideBefore: true, kf: yk(ox + 100, oz - 2600, ox + 60, oz - 560, T18 + 8, null), cas: [{ t0: T46 + 6, t1: T46 + 10, frac: .3 }] }),
    new Army(scene, { geo: yr, mat, cols: 30, rows: 10, sp: 2.8, rider: true, hideBefore: true, kf: yk(ox + 700, oz - 2900, ox + 500, oz - 620, T28, [ox + 520, oz - 110]), cas: [{ t0: T46 + 6, t1: T46 + 12, frac: .3 }] }),
    new Army(scene, { geo: yr, mat, cols: 30, rows: 10, sp: 2.8, rider: true, hideBefore: true, kf: yk(ox - 500, oz - 3000, ox - 380, oz - 640, T28 + 4, [ox + 220, oz - 100]), cas: [{ t0: T46 + 6, t1: T46 + 12, frac: .3 }] }),
  ];
  // 步兵不可胜数：远处大片步卒
  Y.push(new Army(scene, { geo: G('jiyuan', () => M.infantry('ji', 'yuan')), mat, cols: 80, rows: 12, sp: 1.8, hideBefore: true, kf: [{ t: T18 + 2, x: ox + 200, z: oz - 2900, yaw: 0, st: 'march' }, { t: T46 + 10, x: ox + 200, z: oz - 1500, yaw: 0, st: 'hold' }, { t: T54, x: ox + 200, z: oz - 1500, yaw: 0, st: 'rout', dir: PI }] }));
  const chou = new Army(scene, { geo: G('cmdY', () => M.commander('yuan')), mat, cols: 1, rows: 1, rider: true, hideBefore: true, kf: [{ t: T18 - 4, x: ox + 640, z: oz - 2900, yaw: 0, st: 'march' }, { t: T28, x: ox + 500, z: oz - 650, yaw: 0, st: 'hold' }, { t: T38, x: ox + 500, z: oz - 650, yaw: 0, st: 'march' }, { t: T38 + 6, x: ox + 480, z: oz - 125, yaw: PI / 2, st: 'hold' }, { t: T46 + 5, x: ox + 480, z: oz - 125, yaw: PI, st: 'melee' }], cas: [{ t0: T46 + 8, t1: T46 + 8, frac: 1 }] });
  followGroup(scene, chou, M.huiGai('yuan'), [6, -4], T46 + 8.2);
  const lb = new Army(scene, { geo: G('cmdL', () => M.commander('liu')), mat, cols: 1, rows: 1, rider: true, hideBefore: true, kf: [{ t: T18 - 4, x: ox - 420, z: oz - 3000, yaw: 0, st: 'march' }, { t: T28 + 4, x: ox - 400, z: oz - 680, yaw: 0, st: 'hold' }, { t: T46 + 8, x: ox - 400, z: oz - 680, yaw: 0, st: 'rout', dir: PI }] });
  const dust = []; for (let i = 0; i < 50; i++) { const u = i / 50, x = ox + (R() - .3) * 1200, z = oz - 2900 + 2300 * u; dust.push([x, hAt(x, z) + 1, z, T18 - 4 + 14 * u]); }
  emitter(scene, dust, { kind: 'smoke', per: 8, h: 12, r: 40, size: 26, life: 7, dur: 30, color: '#a89070' });
  const armies = { cav, chou, lb, cao };
  const shots = [
    { t: T18, x: ox + 60, z: oz - 300, d: 1700, pitch: .32, yaw: .25 },
    { t: T18 + 7, x: ox + 20, z: oz - 500, d: 260, pitch: .1, yaw: .05 },
    { t: T28, x: ox - 30, z: oz + 30, d: 120, pitch: .24, yaw: -.6 },
    { t: T28 + 6, x: ox + 420, z: oz - 70, d: 160, pitch: .2, yaw: .8 },
    { t: T38, x: ox + 350, z: oz - 120, d: 260, pitch: .3, yaw: 1.2 },
    { t: T38 + 6, x: ox - 40, z: oz + 20, d: 140, pitch: .22, yaw: -2.6 },
    { t: T46, dyn: 'cav', d: 150, pitch: .18, yaw: .4 },
    { t: T46 + 6.5, x: ox + 480, z: oz - 125, d: 130, pitch: .3, yaw: 2.0 },
    { t: T54, x: ox + 100, z: oz - 500, d: 1500, pitch: .42, yaw: .5 },
  ];
  groundDetail(scene, ox, oz, 1600, (x, z) => Math.abs(z - 170) < 90 && Math.abs(x) < 150 || Math.abs(z + 60) < 12, { dens: .006, groves: 12 });
  groundDetail(scene, ox, oz - 100, 350, (x, z) => Math.abs(z - 70) < 90 && Math.abs(x) < 150 || Math.abs(z + 40) < 12, { dens: .04, groves: 0 });
  return { shots, armies, tags: [['cao', '曹操', 'cao'], ['chou', '文丑', 'yuan', T46 + 8], ['lb', '刘备', 'liu']] };
}

// ================== 官渡两营 ==================
// 武帝纪：“紹連營稍前，依沙塠爲屯，東西數十里。公亦分營與相當”；袁绍传：“紹爲高櫓，起土山，射營中，營中皆蒙楯……太祖乃爲發石車，擊紹樓，皆破……紹爲地道，欲襲太祖營。太祖輙於內爲長塹以拒之。”
export function guandu(scene, P, A) {
  const [ox, oz] = proj(P.guandu.lon, P.guandu.lat);
  const S0 = A('standoff', 0), S20 = A('standoff', 20), S30 = A('standoff', 30), S38 = A('standoff', 38), S46 = A('standoff', 46), S56 = A('standoff', 56);
  const W0 = A('wuchao', 0), W20 = A('wuchao', 20), W28 = A('wuchao', 28), C0 = A('collapse', 0), C12 = A('collapse', 12), C20 = A('collapse', 20), END = A('epilogue', 0);
  const zc = oz + 450, zy = oz - 900; // 曹营在南，袁营在北，相距约一千三百米
  decal(scene, ox, oz, 9000, x => {
    x.fillStyle = 'rgba(150,132,96,.2)'; x.fillRect(-4500, -4500, 9000, 9000);
    fields(x, -4200, -4200, 4200, 4200, (a, b) => b > -1500 && b < 900);
    x.fillStyle = 'rgba(176,156,120,.55)'; x.fillRect(-4450, -1350, 8900, 800); // 沙堆一带
    x.fillStyle = 'rgba(110,92,66,.55)'; x.fillRect(-3000, -520, 6000, 1100); // 两营之间踩踏地
    x.strokeStyle = 'rgba(40,30,22,.85)'; x.lineWidth = 7; x.beginPath(); x.moveTo(-1500, 260); x.lineTo(1500, 260); x.stroke(); // 长堑
  });
  // 曹营：官渡城（夯土小城）加东西连营
  const fort = hanCity(scene, ox, zc, 200, { wallH: 8 });
  for (const dx of [-2300, -1500, -800, 800, 1500, 2300]) camp(scene, ox + dx, zc + 40, 480, 300, PI, 'cao');
  // 袁营：沙堆为屯，东西连营
  for (const dx of [-6000, -4800, -3600, -2400, -1600, -800, 0, 800, 1600, 2400, 3600, 4800, 6000]) camp(scene, ox + dx, zy - 120 - Math.abs(dx) * .06, 620, 380, 0, 'yuan', { towerH: 10 });
  const mat = VC;
  // 土山：袁军在曹营前二百步堆起土山，上立高橹，从高处射入营中。八月起筑，逐日加高
  const MH = 26, mounds = [-1300, -700, -100, 500, 1100].map(dx => [ox + dx, oz + 110]);
  const mGeo = M.merge([M.mound(55, MH), M.box(14, 2, 70, 0, MH / 2 - 1, -62, '#86704e').rotateX(.36)]);
  const moundM = mounds.map(([x, z]) => { const m = new THREE.Mesh(mGeo, VCflat); m.position.set(x, hAt(x, z), z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; });
  const towers = [];
  for (const [x, z] of mounds) { const g = new THREE.Group(); const m = new THREE.Mesh(G('etower16', () => M.earthTower(16)), VC); m.castShadow = true; g.add(m); g.position.set(x, hAt(x, z) + MH, z); scene.add(g); towers.push(g); }
  const builders = mounds.map(([x, z]) => new Army(scene, { geo: G('carryY', () => M.carrier('yuan')), mat, cols: 10, rows: 4, sp: 4, loose: 2, hideBefore: true, kf: [{ t: S0 - 2, x, z: z - 70, yaw: 0, st: 'melee', spread: 1.2 }, { t: S20, x, z: z - 60, yaw: 0, st: 'melee', spread: 1.2 }], hideAfter: S20 + 1 }));
  // 霹雳车：曹营栅后，拽索抛石，石块砸向高橹；高橹逐一倒塌
  const TS = 1.8, trebs = [];
  mounds.forEach(([mx], i) => {
    const x = mx + (R() - .5) * 40, z = zc - 128; const base = new THREE.Mesh(G('tbase', M.trebuchetBase), VC); base.position.set(x, hAt(x, z), z); base.rotation.y = PI; base.scale.setScalar(TS); base.castShadow = true; scene.add(base);
    const arm = new THREE.Mesh(G('tarm', M.trebuchetArm), VC); arm.position.set(x, hAt(x, z) + 5.9 * TS, z); arm.rotation.y = PI; arm.scale.setScalar(TS); arm.castShadow = true; scene.add(arm); trebs.push({ arm, ph: i * .7, x, z });
  });
  const pullers = trebs.map(T => new Army(scene, { geo: G('jicao', () => M.infantry('ji', 'cao')), mat, cols: 6, rows: 3, sp: 1.3, loose: .3, hideBefore: true, kf: [{ t: S30 - 2, x: T.x, z: T.z + 13, yaw: 0, st: 'hold' }, { t: S30, x: T.x, z: T.z + 13, yaw: 0, st: 'melee', spread: .8 }, { t: S46, x: T.x, z: T.z + 13, yaw: 0, st: 'hold' }], hideAfter: S56 }));
  const fallT = mounds.map((_, i) => S30 + 4 + i * 1.6);
  MOVERS.push(t => {
    for (const T of trebs) { const u = t < S30 ? 0 : ((t - S30 + T.ph) % 3.2) / 3.2; T.arm.rotation.x = t < S30 || t > S46 ? -.7 : (u < .25 ? -.7 + u / .25 * 2.1 : 1.4 - (u - .25) / .75 * 2.1); }
    moundM.forEach((m, i) => { const g = .3 + .7 * Math.min(1, Math.max(0, (t - S0 + 2) / (S20 - S0 + 2))); m.scale.set(1, g, 1); towers[i].visible = t > S20 - 3; });
    towers.forEach((g, i) => { const u = Math.min(1, Math.max(0, (t - fallT[i]) / 1.5)); g.rotation.z = u * u * 1.3 * (i % 2 ? 1 : -1); g.position.y = hAt(g.position.x, g.position.z) + MH - u * 10; });
  });
  VOLLEYS.push(new Volley(scene, { geo: new THREE.IcosahedronGeometry(1.1, 0), mat: new THREE.MeshStandardMaterial({ color: '#7a7266' }), from: trebs.map(T => [T.x, T.z]), to: mounds, n: 30, t0: S30, t1: S46, h: 70, period: 3.2, spread: 10 }));
  { const hit = mounds.map(([x, z], i) => [x, hAt(x, z) + MH + 4, z, fallT[i] - 1]); emitter(scene, hit, { kind: 'smoke', per: 16, h: 30, r: 14, size: 26, life: 3, dur: 14, color: '#9a8668' }); }
  // 箭雨：从土山高橹射入曹营
  VOLLEYS.push(new Volley(scene, { from: mounds, to: [[ox - 600, zc - 100], [ox, zc - 90], [ox + 600, zc - 100], [ox - 1200, zc - 60], [ox + 1200, zc - 60]], n: 700, t0: S20, t1: S30 + 8, h: 50, period: 2.6, spread: 70 }));
  // 土山上的弩手
  const bowmen = mounds.map(([x, z], i) => new Army(scene, { geo: G('nuyuan', () => M.infantry('nu', 'yuan')), mat, cols: 8, rows: 3, sp: 2.2, yOff: MH, kf: [{ t: S20 - 2, x, z, yaw: 0, st: 'hold' }, { t: S20, x, z, yaw: 0, st: 'melee', spread: .7 }, { t: fallT[i], x, z, yaw: 0, st: 'rout', dir: PI }], hideBefore: true, hideAfter: fallT[i] + 4 }));
  // 地道与长堑：剖面图。袁军从土山后挖地道，曹军在营内挖长堑截断
  const TX = ox + 260, Tz0 = oz + 60, Tz1 = zc - 95, Tdepth = 34;
  const cutU = { uT: FXT_, t0: { value: S46 - 1 }, t1: { value: S56 }, op: { value: 0 } };
  { const L = Tz1 - Tz0 + 60, g = new THREE.PlaneGeometry(L, Tdepth, 1, 1).rotateY(PI / 2);
    const mt = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: cutU,
      vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);\n#include <logdepthbuf_vertex>\n}',
      fragmentShader: `#include <logdepthbuf_pars_fragment>
uniform float uT, t0, t1, op; varying vec2 vU;
void main(){
#include <logdepthbuf_fragment>
  float x = 1. - vU.x, y = vU.y; // x：北(袁)→南(曹)，y：0 底 1 地面
  float p = clamp((uT - t0) / 7., 0., 1.); float tr = clamp((uT - t0 - 1.) / 4., 0., 1.);
  vec3 c = mix(vec3(.10,.065,.035), vec3(.2,.14,.08), smoothstep(.0, 1., y)); c *= .85 + .15 * sin(y * 60. + sin(x * 9.) * 2.);
  float head = mix(.06, .78, p); float tun = step(.38, y) * step(y, .52) * step(.04, x) * step(x, head);
  c = mix(c, vec3(.008,.006,.005), tun);
  float dig = step(abs(x - head), .012) * step(.38, y) * step(y, .52) * (.5 + .5 * sin(uT * 18.));
  c = mix(c, vec3(1., .55, .15), dig);
  float trench = step(abs(x - .86), .03) * step(1. - tr * .7, y);
  c = mix(c, vec3(.006,.005,.004), trench);
  float edge = smoothstep(.0, .02, y) * smoothstep(1., .985, y);
  float a = op * .92 * edge; if (y > .985) { c = vec3(.3,.24,.15); a = op; }
  gl_FragColor = vec4(c, a); }` });
    const m = new THREE.Mesh(g, mt); m.position.set(TX, hAt(TX, (Tz0 + Tz1) / 2) - Tdepth / 2 + 1, (Tz0 + Tz1) / 2); m.renderOrder = 9; m.frustumCulled = false; scene.add(m);
    MOVERS.push(t => { const on = t > S46 - 1 && t < S56; m.visible = on; cutU.op.value = on ? Math.min(1, (t - S46 + 1) / 1.2) * Math.min(1, (S56 - t) / 1.2) : 0; }); }
  // 地面上：长堑（营内）、挖堑的曹军、地道口的土堆
  { const g = new THREE.BoxGeometry(2600, 3, 9); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#2a2016', roughness: 1 })); m.position.set(ox, hAt(ox, zc - 95) - 1.2, zc - 95 + 0); scene.add(m);
    scene.add(M.instances(M.mound(10, 4), VCflat, [[TX - 8, hAt(TX, Tz0 - 20), Tz0 - 20, 0], [TX + 10, hAt(TX, Tz0 - 26), Tz0 - 26, 1]])); }
  const diggers = new Army(scene, { geo: G('jicao', () => M.infantry('ji', 'cao')), mat, cols: 40, rows: 2, sp: 2.2, loose: .5, hideBefore: true, kf: [{ t: S46, x: TX - 30, z: zc - 88, yaw: PI, st: 'melee' }], hideAfter: S56 });
  // 曹营内蒙盾而行的士卒
  const shields = new Army(scene, { geo: G('daocao', () => M.infantry('dao', 'cao')), mat, cols: 60, rows: 6, sp: 3.5, loose: 1, kf: [{ t: S0 - 10, x: ox, z: zc - 120, yaw: PI, st: 'hold' }, { t: S20, x: ox, z: zc - 120, yaw: PI, st: 'melee' }, { t: S46, x: ox, z: zc - 120, yaw: PI, st: 'hold' }], cas: [{ t0: S20, t1: S46, frac: .08 }] });
  // 八月合战：两军在营前交锋，曹军不利退回
  const caoF = new Army(scene, { geo: G('jicao', () => M.infantry('ji', 'cao')), mat, cols: 70, rows: 8, sp: 1.7, kf: [{ t: S0 - 6, x: ox, z: zc - 240, yaw: PI, st: 'march' }, { t: S0 + 4, x: ox, z: oz - 180, yaw: PI, st: 'melee' }, { t: S0 + 9, x: ox, z: oz - 180, yaw: PI, st: 'march' }, { t: S0 + 14, x: ox, z: zc - 240, yaw: 0, st: 'hold' }], hideAfter: S20, cas: [{ t0: S0 + 4, t1: S0 + 10, frac: .15 }] });
  const yuanF = new Army(scene, { geo: G('jiyuan', () => M.infantry('ji', 'yuan')), mat, cols: 110, rows: 10, sp: 1.7, kf: [{ t: S0 - 6, x: ox, z: zy + 300, yaw: 0, st: 'march' }, { t: S0 + 4, x: ox, z: oz - 215, yaw: 0, st: 'melee' }, { t: S0 + 12, x: ox, z: oz - 260, yaw: 0, st: 'hold' }, { t: S0 + 16, x: ox, z: zy + 300, yaw: PI, st: 'march' }], hideAfter: S20, cas: [{ t0: S0 + 4, t1: S0 + 10, frac: .08 }] });
  // 许攸夜奔曹营（第八幕开头）
  const you = new Army(scene, { geo: G('cmdY', () => M.commander('yuan')), mat, cols: 1, rows: 1, rider: true, hideBefore: true, kf: [{ t: W0 - 2, x: ox + 300, z: zy + 100, yaw: 0, st: 'charge' }, { t: W0 + 5, x: ox + 26, z: zc - 222, yaw: -.5, st: 'march' }, { t: W0 + 6.5, x: ox + 22, z: zc - 216, yaw: -1.0, st: 'hold' }], hideAfter: W0 + 9 });
  // 曹操亲率步骑五千出营（打着袁军旗号，人抱束薪），曹洪留守
  const raid = new Army(scene, { geo: G('carry', () => M.carrier('cao')), mat, cols: 40, rows: 14, sp: 1.8, hideBefore: true, kf: [{ t: W20, x: ox, z: zc - 120, yaw: PI * .8, st: 'hold' }, { t: W20 + 4, x: ox + 200, z: zc - 400, yaw: PI * .8, st: 'march' }, { t: W28, x: ox + 900, z: zc - 1500, yaw: PI * .8, st: 'march' }], hideAfter: W28 + 2 });
  const hong = new Army(scene, { geo: G('cmdC', () => M.commander('cao')), mat, cols: 1, rows: 1, rider: true, kf: [{ t: S0, x: ox - 20, z: zc - 215, yaw: PI, st: 'hold' }] });
  // 张郃、高览攻曹洪营，闻琼破而降
  const he = new Army(scene, { geo: G('jiyuan', () => M.infantry('ji', 'yuan')), mat, cols: 90, rows: 12, sp: 1.7, hideBefore: true, kf: [{ t: C0, x: ox - 200, z: zy + 300, yaw: 0, st: 'march' }, { t: C0 + 9, x: ox - 200, z: zc - 300, yaw: 0, st: 'hold' }, { t: C12, x: ox - 200, z: zc - 300, yaw: 0, st: 'hold' }, { t: C12 + 3, x: ox - 200, z: zc - 320, yaw: PI, st: 'hold', spread: 1.1 }], hideAfter: END });
  const heC = new Army(scene, { geo: G('cmdY', () => M.commander('yuan')), mat, cols: 1, rows: 1, rider: true, hideBefore: true, kf: [{ t: C0, x: ox - 200, z: zy + 270, yaw: 0, st: 'march' }, { t: C0 + 9, x: ox - 200, z: zc - 330, yaw: 0, st: 'hold' }, { t: C12 + 3, x: ox - 200, z: zc - 330, yaw: PI, st: 'hold' }], hideAfter: END });
  // 袁军大溃：营中各部向北逃散
  const routers = [-2000, -1000, 0, 1000, 2000].map(dx => new Army(scene, { geo: G('jiyuan', () => M.infantry('ji', 'yuan')), mat, cols: 50, rows: 8, sp: 1.8, loose: 1.2, hideBefore: true, kf: [{ t: C0, x: ox + dx, z: zy - 20, yaw: 0, st: 'hold' }, { t: C20, x: ox + dx, z: zy - 20, yaw: 0, st: 'rout', dir: PI }], hideAfter: END, cas: [{ t0: C20, t1: C20 + 20, frac: .2 }] }));
  // 袁营起火
  const burn = []; for (let i = 0; i < 14; i++) burn.push([ox + (R() - .5) * 4800, 0, zy - 120 + (R() - .5) * 300, C20 + R() * 15]); burn.forEach(b => b[1] = hAt(b[0], b[2]) + 2);
  emitter(scene, burn, { kind: 'fire', per: 16, h: 9, r: 10, size: 4, life: 1.3, dur: END - C20 + 20 }); emitter(scene, burn.map(b => [b[0], b[1] + 6, b[2], b[3]]), { kind: 'smoke', per: 10, h: 120, r: 30, size: 40, life: 10, dur: END - C20 + 20, color: '#2a2420' });
  const shotsX = [];
  // ===== 许攸来投：营门火把下相见，帐中对坐问粮 =====
  // 曹瞒传：“公聞攸來，跣出迎之，撫掌笑曰：子遠，卿來，吾事濟矣！”
  const caoW = new Army(scene, { geo: G('offC', () => M.official('#2e2420', '#7a2418')), mat, cols: 1, rows: 1, hideBefore: true, kf: [{ t: W0 + 2, x: ox + 4, z: zc - 150, yaw: PI, st: 'march' }, { t: W0 + 6.2, x: ox + 16, z: zc - 212, yaw: PI + .6, st: 'hold' }], hideAfter: W0 + 9 });
  const guard = new Army(scene, { geo: G('jicao', () => M.infantry('ji', 'cao')), mat, cols: 3, rows: 2, sp: 1.6, loose: .3, hideBefore: true, kf: [{ t: W0 + 2, x: ox + 2, z: zc - 140, yaw: PI, st: 'march' }, { t: W0 + 6.6, x: ox + 9, z: zc - 205, yaw: PI + .4, st: 'hold' }], hideAfter: W0 + 9 });
  { const gy = hAt(ox, zc - 204); const tor = [[-9, -206], [9, -206], [14, -214], [24, -211]].map(([x, z]) => [ox + x, gy + 2.6, zc + z, W0 - 4]);
    const tg = []; for (const [x, , z] of tor) tg.push([x, gy, z, 0]); scene.add(M.instances(M.merge([M.cyl(.04, .05, 2.6, 0, 1.3, 0, M.COL.woodD, 4), M.cyl(.12, .08, .3, 0, 2.6, 0, '#3a2a1a', 6)]), VC, tg));
    emitter(scene, tor, { kind: 'fire', per: 14, h: 1.2, r: .25, size: .7, life: .6, dur: W20 - W0 + 10 }); fireLight(scene, ox + 18, gy + 4, zc - 218, W0 - 3, 160, 45, W0 + 12 - (W0 - 3)); }
  // 帐中：官署院里搭的厅帐，两人隔几对坐，灯下问粮
  const PX = ox - 30, PZ = zc - 178, py = hAt(PX, PZ);
  { const parts = [M.box(9, .15, 8, 0, .08, 0, '#3e342a'), M.box(5, .04, 3.2, 0, .17, 0, '#5a4630')];
    for (const [x, z] of [[-4, -3.5], [4, -3.5], [-4, 3.5], [4, 3.5]]) parts.push(M.cyl(.13, .15, 3.6, x, 1.8, z, '#5a2a1a', 6));
    parts.push(M.box(.12, 2.6, 7.4, -4.1, 1.3, 0, '#7a6a50')); // 后幕
    parts.push(M.box(.1, 1.7, 3.0, -2.6, .95, 0, '#2a120c'), M.box(.06, 1.5, 2.8, -2.55, .95, 0, '#6a2a1a')); // 屏风
    parts.push(M.box(.9, .32, 1.5, 0, .33, 0, '#2a120c'), M.box(.92, .04, 1.52, 0, .5, 0, '#5a1a10')); // 几
    parts.push(M.box(.3, .2, .4, -.1, .62, .3, '#c8b890'), M.box(.25, .05, .3, .2, .54, -.4, '#8a7a60')); // 简牍
    for (const z of [-2.4, 2.4]) parts.push(M.cyl(.18, .22, .1, -3.2, .22, z, '#3a2a1a', 8), M.cyl(.04, .04, 1.1, -3.2, .75, z, '#3a2a1a', 5), M.cyl(.16, .1, .12, -3.2, 1.32, z, '#6a5a40', 8)); // 灯
    const hall = new THREE.Mesh(M.merge(parts), VC); hall.position.set(PX, py, PZ); hall.castShadow = hall.receiveShadow = true; scene.add(hall);
    const roof = new THREE.Mesh(M.paint(M.hipRoof(8.4, 7.6, 1.8, .8), '#7a4a2a'), VCflat); roof.position.set(PX, py + 3.6, PZ); roof.material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 }); scene.add(roof);
    const fig = new THREE.Group(); fig.position.set(PX, py + .17, PZ); scene.add(fig);
    const c1 = new THREE.Mesh(M.seated('#7a2a1e', '#d8b060', { mat: '#4a3a2a' }), VC); c1.position.set(-1.0, 0, 0); c1.rotation.y = PI / 2; fig.add(c1);
    const c2 = new THREE.Mesh(M.seated('#5a6a5a', '#c8b890', { hat: '#2a2a24', beard: '#5a5048' }), VC); c2.position.set(1.0, 0, 0); c2.rotation.y = -PI / 2; fig.add(c2);
    fig.traverse(o => o.isMesh && (o.castShadow = true));
    MOVERS.push(t => { fig.visible = t > W0 + 8.5 && t < W20; c1.rotation.z = t > W0 + 8.5 && t < W20 ? Math.sin(t * 1.3) * .03 : 0; c2.rotation.x = Math.sin(t * 1.1 + 1) * .03; });
    emitter(scene, [[PX - 3.2, py + 1.42, PZ - 2.4, W0 + 7], [PX - 3.2, py + 1.42, PZ + 2.4, W0 + 7]], { kind: 'fire', per: 10, h: .35, r: .06, size: .35, life: .5, dur: W20 - W0 });
    fireLight(scene, PX + 2.2, py + 1.3, PZ - 2.2, W0 + 7, 8, 9, W20 - W0 - 7); fireLight(scene, PX + .6, py + 2.9, PZ + .8, W0 + 7, 10, 9, W20 - W0 - 7); }
  { const hy = py - hAt(PX, PZ) + .75;
    const br = M.merge([M.cyl(.28, .2, .22, 0, .55, 0, '#2a2420', 8), M.cyl(.03, .03, .45, .15, .22, 0, '#2a2420', 4), M.cyl(.03, .03, .45, -.15, .22, 0, '#2a2420', 4), M.cyl(.03, .03, .45, 0, .22, .15, '#2a2420', 4)]);
    const brm = new THREE.Mesh(br, VC); brm.position.set(PX + 2.2, py + .15, PZ - 2.2); scene.add(brm);
    emitter(scene, [[PX + 2.2, py + .85, PZ - 2.2, W0 + 7]], { kind: 'fire', per: 16, h: .5, r: .14, size: .45, life: .5, dur: W20 - W0 });
  shotsX.push({ t: W0 + 5, x: ox + 17, z: zc - 212, d: 30, pitch: .38, yaw: 1.0, yo: 1.4 }, { t: W0 + 7.2, x: ox + 17, z: zc - 212, d: 12, pitch: .25, yaw: 1.9, yo: 1.4 },
    { t: W0 + 8.5, x: PX, z: PZ, d: 8, pitch: .36, yaw: .6, cut: true, yo: hy }, { t: W0 + 13, x: PX, z: PZ, d: 4.6, pitch: .24, yaw: .35, yo: hy }, { t: W0 + 17, x: PX - 1, z: PZ, d: 3.6, pitch: .2, yaw: 1.45, yo: hy }); }
  // ===== 两军对垒的阵势（袁军十余万、曹军不满一万，画面示意数千） =====
  const S10 = A('standoff', 10);
  const yl = [];
  for (let i = 0; i < 9; i++) { // 袁军：连营前列阵的步兵方阵
    const dx = -4800 + i * 1200, zz = oz - 380 - Math.abs(dx) * .04;
    yl.push(new Army(scene, { geo: G(i % 3 === 1 ? 'nuyuan' : 'jiyuan', () => M.infantry(i % 3 === 1 ? 'nu' : 'ji', 'yuan')), mat, cols: 70, rows: 9, sp: 1.8, loose: .5, hideBefore: true, kf: [{ t: S0 - 4, x: ox + dx, z: zy - 100, yaw: 0, st: 'march' }, { t: S0 + 7, x: ox + dx, z: zz, yaw: 0, st: 'hold' }, { t: C20, x: ox + dx, z: zz, yaw: 0, st: 'rout', dir: PI }], hideAfter: C20 + 25 }));
  }
  for (const dx of [-6000, 6000]) yl.push(new Army(scene, { geo: G('ridyuan', () => M.rider('yuan')), mat, cols: 30, rows: 6, sp: 2.6, rider: true, hideBefore: true, kf: [{ t: S0 - 4, x: ox + dx, z: zy - 300, yaw: 0, st: 'march' }, { t: S0 + 8, x: ox + dx * .95, z: oz - 600, yaw: 0, st: 'hold' }, { t: C20, x: ox + dx * .95, z: oz - 600, yaw: 0, st: 'rout', dir: PI }], hideAfter: C20 + 25 }));
  // 袁军前出的弓弩手，与曹营对射
  const sk = [-2500, -1500, -500, 500, 1500, 2500].map(dx => new Army(scene, { geo: G('nuyuan', () => M.infantry('nu', 'yuan')), mat, cols: 30, rows: 3, sp: 2.2, loose: .6, hideBefore: true, kf: [{ t: S0 + 4, x: ox + dx, z: oz - 300, yaw: 0, st: 'march' }, { t: S0 + 12, x: ox + dx, z: oz + 20, yaw: 0, st: 'hold' }, { t: S46 + 4, x: ox + dx, z: oz + 20, yaw: 0, st: 'hold' }, { t: S46 + 12, x: ox + dx, z: oz - 300, yaw: PI, st: 'march' }], hideAfter: S56, cas: [{ t0: S0 + 14, t1: S46, frac: .22 }] }));
  // 曹军：各营栅内列阵守御
  const cl = [-2300, -1500, -800, 800, 1500, 2300].map((dx, i) => new Army(scene, { geo: G(i % 2 ? 'nucao' : 'jicao', () => M.infantry(i % 2 ? 'nu' : 'ji', 'cao')), mat, cols: 45, rows: 5, sp: 1.8, loose: .4, kf: [{ t: S0 - 10, x: ox + dx, z: zc - 85, yaw: PI, st: 'hold' }], hideAfter: END, cas: [{ t0: S20, t1: S46, frac: .06 }] }));
  // 营前旗阵
  for (let x = -6000; x <= 6000; x += 400) { const f = M.jing('yuan', 9); const zz = zy + 70 - Math.abs(x) * .06; f.position.set(ox + x, hAt(ox + x, zz), zz); scene.add(f); }
  for (let x = -2600; x <= 2600; x += 260) { const f = M.jing('cao', 8); f.position.set(ox + x, hAt(ox + x, zc - 125), zc - 125); f.rotation.y = PI; scene.add(f); }
  // 对射：袁军弓弩手射曹营栅，曹营弩手还射
  const skP = [-2500, -1500, -500, 500, 1500, 2500].map(dx => [ox + dx, oz + 20]), caoP = [-2300, -1500, -800, 0, 800, 1500, 2300].map(dx => [ox + dx, zc - 110]);
  VOLLEYS.push(new Volley(scene, { from: skP, to: caoP, n: 900, t0: S0 + 12, t1: S46 + 4, h: 40, period: 2.6, spread: 140 }));
  VOLLEYS.push(new Volley(scene, { from: caoP, to: skP, n: 600, t0: S0 + 13, t1: S46 + 4, h: 36, period: 2.9, spread: 120 }));
  // 烟尘：两营之间的尘土、各营炊烟、高橹倒塌起火
  const dust = []; for (let x = -3200; x <= 3200; x += 260) dust.push([ox + x, hAt(ox + x, oz + 120) + 2, oz + 120 + (R() - .5) * 200, S0 + 6 + R() * 4]);
  emitter(scene, dust, { kind: 'smoke', per: 6, h: 22, r: 140, size: 70, life: 8, dur: S56 - S0, color: '#a08c6c' });
  const cook = []; for (const dx of [-6000, -4800, -3600, -2400, -1600, -800, 0, 800, 1600, 2400, 3600, 4800, 6000]) cook.push([ox + dx + (R() - .5) * 300, hAt(ox + dx, zy - 120) + 3, zy - 120 - Math.abs(dx) * .06 + (R() - .5) * 200, -100]);
  for (const dx of [-2300, -1500, -800, 800, 1500, 2300]) cook.push([ox + dx, hAt(ox + dx, zc + 60) + 3, zc + 60, -100]);
  emitter(scene, cook, { kind: 'smoke', per: 8, h: 110, r: 16, size: 28, life: 14, color: '#4a443c' });
  const tf = mounds.map(([x, z], i) => [x, hAt(x, z) + 22, z, fallT[i] + 1]);
  emitter(scene, tf, { kind: 'fire', per: 14, h: 8, r: 8, size: 4, life: 1.2, dur: 26 }); emitter(scene, tf.map(f => [f[0], f[1] + 6, f[2], f[3]]), { kind: 'smoke', per: 10, h: 90, r: 14, size: 30, life: 9, dur: 30 });
  shotsX.push({ t: S10, dyn: 'yl4', d: 70, pitch: .14, yaw: .55, yo: 2 }, { t: S10 + 5, dyn: 'cl2', d: 60, pitch: .14, yaw: PI + .5, yo: 2 });
  const armies = { raid, you, he: heC, hong, caoW, yl4: yl[4], cl2: cl[3] };
  const shots = [
    { t: S0, x: ox, z: oz - 300, d: 17000, pitch: .78, yaw: -.25 },
    { t: S0 + 4.5, x: ox, z: oz - 250, d: 4200, pitch: .5, yaw: -.5 },
    { t: S0 + 8, x: ox + 40, z: oz - 200, d: 220, pitch: .2, yaw: 1.3 },
    { t: S20, x: mounds[2][0], z: mounds[2][1] + 60, d: 260, pitch: .22, yaw: 1.2, yo: 15 },
    { t: S20 + 6, x: ox - 120, z: zc - 105, d: 45, pitch: .12, yaw: 2.6 },
    { t: S30, x: trebs[1].x, z: trebs[1].z, d: 80, pitch: .3, yaw: 1.2, yo: 4 },
    { t: S30 + 5, x: mounds[1][0], z: mounds[1][1], d: 150, pitch: .18, yaw: .6 },
    { t: S38, x: ox - 400, z: oz + 220, d: 700, pitch: .22, yaw: 1.2 },
    { t: S46, x: TX, z: (Tz0 + Tz1) / 2, d: 330, pitch: .04, yaw: PI / 2 },
    { t: S46 + 6, x: TX - 30, z: zc - 92, d: 40, pitch: .2, yaw: .9 },
    { t: W0, dyn: 'you', d: 120, pitch: .2, yaw: .6 },
    { t: W20, dyn: 'raid', d: 260, pitch: .3, yaw: -2.2 },
    { t: C0, x: ox - 200, z: oz - 200, d: 1600, pitch: .38, yaw: -.6 },
    { t: C0 + 6, dyn: 'he', d: 140, pitch: .18, yaw: .4 },
    { t: C12, x: ox - 200, z: zc - 310, d: 80, pitch: .22, yaw: 2.6 },
  ];
  // 阵线：中远景时在地上画出两军连营的范围
  const fronts = [
    { side: 'yuan', name: '袁军连营　东西数十里', pts: [[ox - 6300, zy - 500], [ox - 3000, zy - 300], [ox, zy - 120], [ox + 3000, zy - 300], [ox + 6300, zy - 500]], t0: S0 - 2, t1: C20 },
    { side: 'cao', name: '曹军分营　依官渡城', pts: [[ox - 2600, zc + 40], [ox, zc + 40], [ox + 2600, zc + 40]], t0: S0 - 2, t1: END },
  ];
  shots.push(...shotsX); shots.sort((a, b) => a.t - b.t);
  { const zC = zc - oz, zY = zy - oz, av = (x, z) => (Math.abs(x) < 280 && Math.abs(z - zC) < 290) || (Math.abs(x) < 2700 && z > zC - 140 && z < zC + 240) || (Math.abs(x) < 6700 && z > zY - 560 && z < -300) || Math.abs(z - 260) < 8;
    groundDetail(scene, ox, oz, 7000, av, { dens: .0001, groves: 30, dunes: 70 });
    groundDetail(scene, ox, oz, 900, av, { dens: .006, groves: 0, dunes: 14 });
    groundDetail(scene, ox, zc - 300, 260, (x, z) => av(x, z + zc - 300 - oz), { dens: .05, groves: 0 }); }
  const marks = [{ name: '袁军地道', side: 'yuan', x: TX, y: hAt(TX, Tz0 + 60) - 12, z: Tz0 + 60, t0: S46, t1: S56 }, { name: '曹军长堑', side: 'cao', x: TX, y: hAt(TX, zc - 95), z: zc - 95, t0: S46 + 2, t1: S56 }, { name: '土山　高橹', side: 'yuan', x: mounds[2][0], y: hAt(mounds[2][0], mounds[2][1]) + MH + 18, z: mounds[2][1], t0: S20, t1: fallT[2] }, { name: '霹雳车', side: 'cao', x: trebs[2].x, y: hAt(trebs[2].x, trebs[2].z) + 14, z: trebs[2].z, t0: S30, t1: S46 }];
  marks.push({ name: '曹操', side: 'cao', x: PX - 1, y: py + 1.75, z: PZ, t0: W0 + 8.6, t1: W20 - 1 }, { name: '许攸', side: 'yuan', x: PX + 1, y: py + 1.75, z: PZ, t0: W0 + 8.6, t1: W20 - 1 });
  return { shots, armies, fronts, marks, tags: [['you', '许攸', 'yuan', W0 + 9], ['caoW', '曹操', 'cao', W0 + 9], ['hong', '曹洪', 'cao'], ['he', '张郃 高览', 'yuan']] };
}

// ================== 乌巢 ==================
// 曹瞒传：“袁氏輜重有萬餘乘，在故市、烏巢，屯軍無嚴備……皆用袁軍旗幟，銜枚縛馬口，夜從間道出，人抱束薪……旣至，圍屯，大放火，營中驚亂。”
export function wuchao(scene, P, A) {
  const [ox, oz] = proj(P.wuchao.lon, P.wuchao.lat);
  const T40 = A('wuchao', 40), T50 = A('wuchao', 50), T60 = A('wuchao', 60), END = A('collapse', 0);
  decal(scene, ox, oz, 5000, x => { fields(x, -2400, -2400, 2400, 2400, (a, b) => Math.abs(a) < 520 && Math.abs(b) < 420); x.fillStyle = 'rgba(110,92,66,.6)'; x.fillRect(-460, -360, 920, 720); road(x, [[0, -2400], [0, -380]], 9); road(x, [[-2400, 600], [-470, 60]], 8); });
  camp(scene, ox, oz, 900, 700, 0, 'yuan');
  // 囷：成排的圆形粮仓
  const gr = []; for (let x = -340; x <= 340; x += 34) for (let z = -260; z <= -60; z += 40) gr.push([ox + x, hAt(ox + x, oz + z), oz + z, 0, .9 + R() * .3]);
  scene.add(M.instances(M.granary(), VC, gr));
  // 车：停放的辎车（万余乘，画面示意数百）
  const ct = []; for (let x = -400; x <= 400; x += 7) for (let z = 40; z <= 300; z += 9) if (R() < .75) ct.push([ox + x + (R() - .5) * 2, hAt(ox + x, oz + z), oz + z, (R() - .5) * .4]);
  scene.add(M.instances(M.cart(), VC, ct));
  scatterTrees(scene, ox, oz, 2200, 160, (x, z) => Math.abs(x) < 520 && Math.abs(z) < 420);
  const mat = VC;
  // 淳于琼部：见曹兵少，出营列阵，被急击退保营
  const qk = [{ t: T40 - 20, x: ox, z: oz - 200, yaw: PI, st: 'hold' }, { t: T40, x: ox, z: oz + 0, yaw: PI, st: 'march' }, { t: T40 + 4, x: ox - 30, z: oz + 420, yaw: PI, st: 'hold' }, { t: T40 + 6, x: ox - 30, z: oz + 420, yaw: PI, st: 'melee' }, { t: T40 + 9, x: ox - 30, z: oz + 400, yaw: PI, st: 'march' }, { t: T40 + 13, x: ox, z: oz + 100, yaw: 0, st: 'melee' }, { t: T60 + 4, x: ox, z: oz + 100, yaw: 0, st: 'rout', dir: PI }];
  const qiong = new Army(scene, { geo: G('jiyuan', () => M.infantry('ji', 'yuan')), mat, cols: 70, rows: 12, sp: 1.7, kf: qk, cas: [{ t0: T40 + 6, t1: T60 + 10, frac: .45 }] });
  const qiongC = new Army(scene, { geo: G('cmdY', () => M.commander('yuan')), mat, cols: 1, rows: 1, rider: true, kf: qk.map(k => ({ ...k, z: k.z - 25 })), cas: [{ t0: T60 + 6, t1: T60 + 6, frac: 1 }] });
  // 曹军：打袁军旗号，抱薪而来，天明到达，围屯放火
  const ck = [{ t: T40 - 8, x: ox - 300, z: oz + 1500, yaw: PI * .9, st: 'march' }, { t: T40 + 4, x: ox - 40, z: oz + 520, yaw: PI, st: 'hold' }, { t: T40 + 6, x: ox - 40, z: oz + 470, yaw: PI, st: 'melee' }, { t: T40 + 13, x: ox, z: oz + 200, yaw: PI, st: 'melee', spread: 1.6 }];
  const raid = new Army(scene, { geo: G('carry', () => M.carrier('cao')), mat, cols: 60, rows: 12, sp: 1.8, kf: ck, cas: [{ t0: T40 + 6, t1: T60 + 10, frac: .06 }] });
  const caoC = new Army(scene, { geo: G('cmdC', () => M.commander('cao')), mat, cols: 1, rows: 1, rider: true, kf: ck.map(k => ({ ...k, z: k.z + 40 })) });
  // 用袁军旗号：曹军队中打的是袁军的黄旗
  for (let i = 0; i < 8; i++) { const f = M.jing('yuan', 7); scene.add(f); const lx = (i - 3.5) * 14; MOVERS.push(t => { const [x, z, y] = raid.center(t); f.position.set(x + lx, hAt(x + lx, z + 12), z + 12); f.rotation.y = y; f.visible = raid.mesh.visible; }); }
  // 袁军援骑：从西面赶来，在曹军背后
  const relief = new Army(scene, { geo: G('ridyuan', () => M.rider('yuan')), mat, cols: 24, rows: 8, sp: 2.8, rider: true, hideBefore: true, kf: [{ t: T50 - 2, x: ox - 2600, z: oz + 700, yaw: PI / 2, st: 'charge' }, { t: T50 + 10, x: ox - 520, z: oz + 520, yaw: PI / 2, st: 'melee' }, { t: T60 + 6, x: ox - 520, z: oz + 520, yaw: PI / 2, st: 'rout', dir: -PI / 2 }], cas: [{ t0: T50 + 10, t1: T60 + 8, frac: .35 }] });
  // 大火：曹军从南面车阵点起，火势向北烧到粮囤（每处点燃时间按位置推算）
  const ign0 = T50 + 3, fz = z => ign0 + (oz + 320 - z) / 380 * 16;
  const cartF = ct.filter((_, i) => i % 3 === 0).map(c => [c[0], c[1] + .8, c[2], fz(c[2]) + R() * 3, 4 + R() * 3]);
  const granF = gr.map(g => [g[0], g[1] + 2, g[2], fz(g[2]) + R() * 3, 9 + R() * 5]);
  flames(scene, cartF.concat(granF), { dur: END - T50 + 40 });
  const fire = granF.map(f => [f[0], f[1] + 6, f[2], f[3]]).concat(cartF.filter((_, i) => i % 2 === 0).map(f => [f[0], f[1] + 2, f[2], f[3]]));
  emitter(scene, fire, { kind: 'fire', per: 14, h: 16, r: 6, size: 8, life: 1.3, dur: END - T50 + 40 });
  emitter(scene, fire.filter((_, i) => i % 3 === 0).map(f => [f[0], f[1] + 6, f[2], f[3] + 1]), { kind: 'fire', per: 10, h: 70, r: 26, size: 1.2, life: 3.2, dur: END - T50 + 40 }); // 火星
  emitter(scene, fire.filter((_, i) => i % 2 === 0).map(f => [f[0], f[1] + 12, f[2], f[3] + 1]), { kind: 'smoke', per: 9, h: 220, r: 40, size: 70, life: 12, dur: END - T50 + 40, color: '#24180f' });
  for (let i = 0; i < 6; i++) { const z = oz + 260 - i * 95, x = ox + (i % 2 ? 160 : -160); fireLight(scene, x, hAt(x, z) + 40, z, fz(z) + 1, 1.2e5, 1100); }
  // 纵火的士卒：在车阵间抱薪点火
  const igniters = [-300, -150, 0, 150, 300].map(dx => new Army(scene, { geo: G('carry', () => M.carrier('cao')), mat, cols: 8, rows: 3, sp: 3.2, loose: 1.2, hideBefore: true, kf: [{ t: T50 + 1, x: ox + dx, z: oz + 330, yaw: PI, st: 'march' }, { t: T50 + 5, x: ox + dx, z: oz + 280, yaw: PI, st: 'melee', spread: 1.4 }, { t: T60 + 2, x: ox + dx, z: oz + 160, yaw: PI, st: 'melee', spread: 1.6 }], hideAfter: END + 10 }));
  const armies = { raid, qiong: qiongC, relief, cao: caoC };
  const shots = [
    { t: T40, x: ox, z: oz + 300, d: 1300, pitch: .35, yaw: .3 },
    { t: T40 + 5, x: ox - 40, z: oz + 470, d: 160, pitch: .2, yaw: 1.6 },
    { t: T50, dyn: 'relief', d: 200, pitch: .2, yaw: -2.0 },
    { t: T50 + 6, x: ox - 10, z: oz + 285, d: 34, pitch: .12, yaw: .5 },
    { t: T50 + 10, x: ox + 40, z: oz + 250, d: 90, pitch: .16, yaw: -.7 },
    { t: T60, x: ox, z: oz - 150, d: 160, pitch: .14, yaw: .5 },
    { t: T60 + 4, x: ox, z: oz - 60, d: 520, pitch: .3, yaw: .2 },
    { t: T60 + 8, x: ox, z: oz, d: 1500, pitch: .4, yaw: -.4 },
  ];
  groundDetail(scene, ox, oz, 1400, (x, z) => Math.abs(x) < 480 && Math.abs(z) < 380, { dens: .004, groves: 14, reeds: [] });
  groundDetail(scene, ox, oz, 600, (x, z) => Math.abs(x) < 480 && Math.abs(z) < 380, { dens: .02, groves: 0 });
  return { shots, armies, tags: [['qiong', '淳于琼', 'yuan', T60 + 6], ['cao', '曹操', 'cao']] };
}
