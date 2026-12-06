// 汉末器物模型（米为单位）。形制依据：汉画像石、杨家湾/咸阳出土兵马俑、汉代陶楼陶仓、居延汉简所记装备。
// 颜色多为画面推想：史书未载两军服色、旗色。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const C = THREE.Color;
export const COL = {
  iron: '#34332f', ironL: '#5a5850', lacq: '#1e1a18', skin: '#a07a5c', trou: '#3a3028', shoe: '#221a14',
  caoT: '#b4281a', yuanT: '#d09a2a', liuT: '#2e5a54', redCap: '#9a2216', wood: '#5a3e26', woodD: '#3a2818',
  horse: '#4a3626', horse2: '#6a4a30', horse3: '#2a201a', saddle: '#4a2a1a', shieldC: '#8a2014', shieldY: '#a07a24',
  earth: '#9a8466', earthD: '#7e6a50', tile: '#3a3836', plaster: '#c8bca4', thatch: '#8a7a58', canvas: '#a89878', leaf: '#4a5232', leaf2: '#5e6438',
};
export const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; const col = new C(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
export const box = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
export const cyl = (r0, r1, h, x, y, z, c, s = 6) => paint(new THREE.CylinderGeometry(r0, r1, h, s).translate(x, y, z), c);
export const sph = (r, x, y, z, c, ws = 6, hs = 5) => paint(new THREE.SphereGeometry(r, ws, hs).translate(x, y, z), c);
export const cone = (r, h, x, y, z, c, s = 6) => paint(new THREE.ConeGeometry(r, h, s).translate(x, y, z), c);
export const merge = a => mergeGeometries(a);

// ---------- 步兵 ----------
// 汉代步兵：札甲（铁甲片编缀，黑漆或铁色）罩在袍外，下摆露出袍色；头戴兜鍪或赤帻；
// 兵器以戟为主（矛头加横出的“援”），另有刀盾手（环首刀+长盾）、弩手（汉军以弩为长技）。
function body(tun, helm) {
  const p = [
    box(.13, .78, .15, -.1, .39, 0, COL.trou), box(.13, .78, .15, .1, .39, 0, COL.trou),
    box(.15, .08, .24, -.1, .04, .04, COL.shoe), box(.15, .08, .24, .1, .04, .04, COL.shoe),
    cyl(.21, .31, .56, 0, .78, 0, tun, 7), // 袍下摆（加长，阵营色）
    box(.42, .52, .27, 0, 1.24, 0, COL.iron), // 札甲身甲
    box(.44, .06, .29, 0, 1.08, 0, COL.ironL), box(.44, .05, .29, 0, 1.3, 0, COL.ironL), // 甲片横排的亮线
    box(.15, .22, .28, -.29, 1.4, 0, tun), box(.15, .22, .28, .29, 1.4, 0, tun), // 披膊（阵营色）
    box(.3, .08, .3, 0, 1.5, 0, tun), // 领巾
    box(.1, .44, .12, -.3, 1.12, .04, tun), box(.1, .44, .12, .3, 1.12, .04, tun), // 袖
    cyl(.07, .08, .1, 0, 1.53, 0, COL.skin), sph(.115, 0, 1.64, .01, COL.skin),
  ];
  if (helm) p.push(sph(.135, 0, 1.69, 0, COL.iron, 7, 4).scale(1, .85, 1), box(.26, .14, .05, 0, 1.6, -.11, COL.iron), cone(.06, .3, 0, 1.92, 0, tun, 5)); // 兜鍪、顿项、缨
  else p.push(box(.25, .1, .25, 0, 1.73, 0, tun), box(.12, .1, .12, 0, 1.8, -.03, tun)); // 帻（阵营色）
  return p;
}
export function infantry(kind, side) {
  const tun = side === 'cao' ? COL.caoT : side === 'yuan' ? COL.yuanT : COL.liuT;
  const p = body(tun, kind !== 'nu');
  if (kind === 'ji') { // 戟：长约 3 米
    p.push(cyl(.022, .022, 3.0, .34, 1.6, -.05, COL.wood, 4), cone(.035, .32, .34, 3.25, -.05, COL.ironL, 4), box(.28, .04, .02, .46, 3.0, -.05, COL.ironL));
  } else if (kind === 'dao') { // 环首刀 + 长盾
    p.push(box(.05, .82, .02, .34, 1.15, .14, COL.ironL), paint(new THREE.TorusGeometry(.04, .012, 4, 8).translate(.34, 1.6, .14), COL.ironL));
    const sh = box(.5, 1.02, .05, -.32, 1.05, .22, side === 'cao' ? COL.shieldC : COL.shieldY); p.push(sh, box(.05, .9, .07, -.32, 1.05, .25, COL.woodD));
  } else if (kind === 'nu') { // 弩：木臂铜机，平端
    p.push(box(.06, .06, .7, .12, 1.32, .3, COL.wood), box(.9, .05, .05, .12, 1.34, .6, COL.woodD), box(.05, .1, .08, .12, 1.25, .2, '#8a6a30'));
  }
  return merge(p);
}
// ---------- 骑兵 ----------
// 汉末尚无马镫（最早实物见于西晋），鞍有前后鞍桥；骑兵持矛或戟，部分披甲。马较矮壮。
export function rider(side, kind = 'mao', horseC = COL.horse) {
  const tun = side === 'cao' ? COL.caoT : side === 'yuan' ? COL.yuanT : COL.liuT;
  const p = [
    box(.56, .62, 1.7, 0, 1.22, 0, horseC), // 马身
    box(.5, .5, .5, 0, 1.25, .75, horseC), box(.5, .5, .5, 0, 1.25, -.75, horseC),
    box(.3, .62, .34, 0, 1.68, 1.0, horseC).rotateX(0), box(.24, .26, .56, 0, 1.92, 1.32, horseC), // 颈、头
    box(.06, .14, .04, -.08, 2.08, 1.15, horseC), box(.06, .14, .04, .08, 2.08, 1.15, horseC), // 耳
    box(.08, .4, .5, 0, 1.75, .78, COL.horse3), // 鬃
    cyl(.05, .1, .7, 0, 1.15, -1.05, COL.horse3, 4).rotateX(.0),
    ...[[-.18, .62], [.18, .62], [-.18, -.62], [.18, -.62]].map(([x, z]) => box(.13, .95, .15, x, .48, z, horseC)),
    box(.6, .14, .7, 0, 1.58, 0, COL.saddle), box(.5, .2, .08, 0, 1.68, .34, COL.saddle), box(.5, .2, .08, 0, 1.68, -.34, COL.saddle), // 鞍桥
    // 骑者
    box(.13, .5, .15, -.3, 1.38, .08, COL.trou), box(.13, .5, .15, .3, 1.38, .08, COL.trou),
    cyl(.2, .26, .32, 0, 1.78, 0, tun, 7), box(.4, .48, .26, 0, 2.12, 0, COL.iron), box(.42, .05, .28, 0, 1.98, 0, COL.ironL),
    box(.14, .2, .26, -.27, 2.28, 0, tun), box(.14, .2, .26, .27, 2.28, 0, tun), box(.3, .08, .3, 0, 2.38, 0, tun),
    sph(.11, 0, 2.52, .02, COL.skin), sph(.13, 0, 2.57, 0, COL.iron, 7, 4).scale(1, .85, 1), cone(.06, .3, 0, 2.8, 0, tun, 5),
    box(.62, .3, .9, 0, 1.38, 0, tun), // 马衣（阵营色）
  ];
  if (kind === 'mao') p.push(cyl(.022, .022, 3.8, .3, 2.3, .3, COL.wood, 4).rotateX(0).applyMatrix4(new THREE.Matrix4().makeRotationX(-1.15).setPosition(0, 1.2, -.6)), cone(.035, .35, .3, 4.2, .3, COL.ironL, 4).applyMatrix4(new THREE.Matrix4().makeRotationX(-1.15).setPosition(0, 1.2, -.6)));
  return merge(p);
}
// 主将：骑者加披风和冠饰
export function commander(side) {
  const g = rider(side, 'mao', COL.horse2);
  return merge([g, box(.5, .7, .05, 0, 2.05, -.2, side === 'cao' ? '#6a1a12' : '#5a4418'), box(.04, .3, .04, 0, 2.8, 0, '#c8b890')]);
}
// 倒地者（尸体）用同一模型旋转即可

// ---------- 旗帜 ----------
// 汉代“旌”：竖杆顶端横木，下垂长条旗面，旗边缀“斿”（飘带），杆头饰羽或牦牛尾。
// 《释名》：“熊虎为旗，军将所建”。旗面画兽形纹，两军纹样和颜色为画面推想。
const flagTexCache = {};
export function flagTex(side, beast) {
  const key = side + beast; if (flagTexCache[key]) return flagTexCache[key];
  const c = document.createElement('canvas'); c.width = 128; c.height = 512; const x = c.getContext('2d');
  const base = side === 'cao' ? '#8e2418' : side === 'yuan' ? '#b08a38' : '#2e5a54', ink = side === 'yuan' ? '#2a1a10' : '#1a0e0a';
  x.fillStyle = base; x.fillRect(0, 0, 128, 512);
  x.fillStyle = ink; x.fillRect(0, 0, 128, 26); x.fillRect(0, 486, 128, 26); x.fillRect(0, 0, 10, 512); x.fillRect(118, 0, 10, 512);
  // 云气纹边带
  x.strokeStyle = ink; x.lineWidth = 5;
  for (let y = 40; y < 480; y += 60) { x.beginPath(); x.arc(30, y, 14, 0, Math.PI * 1.5); x.stroke(); x.beginPath(); x.arc(98, y + 30, 14, Math.PI, Math.PI * 2.5); x.stroke(); }
  // 兽形（虎或熊）剪影，汉画像石式的侧身奔兽
  x.save(); x.translate(64, 260); x.fillStyle = ink;
  if (beast === 'tiger') { x.beginPath(); x.ellipse(0, 0, 22, 70, 0, 0, Math.PI * 2); x.fill(); x.beginPath(); x.ellipse(0, -80, 20, 22, 0, 0, Math.PI * 2); x.fill(); for (const [a, b] of [[-26, 40], [26, 40], [-26, -40], [26, -40]]) { x.fillRect(a - 5 + (a > 0 ? 0 : -8), b, 18, 8); } x.lineWidth = 7; x.beginPath(); x.moveTo(0, 66); x.bezierCurveTo(30, 100, -30, 120, 10, 150); x.stroke(); x.fillStyle = base; for (let i = -40; i < 50; i += 22) x.fillRect(-14, i, 28, 6); }
  else { x.beginPath(); x.ellipse(0, 0, 30, 64, 0, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(0, -78, 24, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(-16, -98, 8, 0, Math.PI * 2); x.arc(16, -98, 8, 0, Math.PI * 2); x.fill(); for (const [a, b] of [[-32, 30], [32, 30], [-32, -30], [32, -30]]) x.fillRect(a - 9, b, 18, 12); }
  x.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; flagTexCache[key] = t; return t;
}
export const windU = { value: 0 };
const clothMats = {};
export function clothMat(side, beast = 'tiger') {
  const k = side + beast; if (clothMats[k]) return clothMats[k];
  const m = new THREE.MeshStandardMaterial({ map: flagTex(side, beast), side: THREE.DoubleSide, roughness: .9 });
  m.onBeforeCompile = s => {
    s.uniforms.uT = windU;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
float fr=1.-uv.y; transformed.z+=sin(uT*3.+position.y*1.7+position.x*2.)*.18*fr+sin(uT*5.3+position.y*3.1)*.06*fr; transformed.x+=fr*fr*.25;`);
  };
  return clothMats[k] = m;
}
const poleM = new THREE.MeshStandardMaterial({ color: COL.wood, roughness: .8 }), plumeM = new THREE.MeshStandardMaterial({ color: '#d8d0c0', roughness: 1 }), plumeK = new THREE.MeshStandardMaterial({ color: '#1a1614', roughness: 1 });
export function jing(side, h = 7, scale = 1, beast) {
  const g = new THREE.Group(); beast = beast || (side === 'cao' ? 'tiger' : 'bear');
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.05 * scale, .06 * scale, h, 5), poleM); pole.position.y = h / 2; g.add(pole);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(.03 * scale, .03 * scale, 1.0 * scale, 4), poleM); bar.rotation.z = Math.PI / 2; bar.position.set(.5 * scale, h - .25 * scale, 0); g.add(bar);
  const fw = .8 * scale, fh = 3.2 * scale;
  const cg = new THREE.PlaneGeometry(fw, fh, 2, 10); cg.translate(fw / 2 + .06, -fh / 2, 0);
  const cloth = new THREE.Mesh(cg, clothMat(side, beast)); cloth.position.set(0, h - .25 * scale, 0); cloth.castShadow = true; g.add(cloth);
  for (let i = 0; i < 3; i++) { // 斿
    const sg = new THREE.PlaneGeometry(.1 * scale, 1.4 * scale, 1, 5); sg.translate(0, -.7 * scale, 0);
    const s = new THREE.Mesh(sg, clothMat(side, beast)); s.position.set(.06 + (i + .5) * fw / 3, h - .25 * scale - fh, 0); g.add(s);
  }
  const pl = new THREE.Mesh(new THREE.ConeGeometry(.16 * scale, .7 * scale, 6), side === 'yuan' ? plumeK : plumeM); pl.position.y = h + .3 * scale; pl.rotation.x = Math.PI; g.add(pl);
  g.traverse(o => o.isMesh && (o.castShadow = true));
  return g;
}
// 主将的“麾”与“盖”：关羽传“羽望見良麾蓋”。盖为伞形车盖，立于主将身旁（或车上）；麾为大旗。
export function huiGai(side) {
  const g = new THREE.Group();
  const hui = jing(side, 10, 1.6); hui.position.set(-1.6, 0, -.5); g.add(hui);
  const gai = new THREE.Group();
  const p = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 4.2, 5), poleM); p.position.y = 2.1; gai.add(p);
  const cv = new THREE.Mesh(new THREE.ConeGeometry(1.6, .55, 16, 1, true), new THREE.MeshStandardMaterial({ color: side === 'cao' ? '#5a1810' : '#7a5a1e', side: THREE.DoubleSide, roughness: .8 })); cv.position.y = 4.3; gai.add(cv);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, f = new THREE.Mesh(new THREE.PlaneGeometry(.12, .5), new THREE.MeshStandardMaterial({ color: '#2a1a10', side: THREE.DoubleSide })); f.position.set(Math.cos(a) * 1.58, 3.8, Math.sin(a) * 1.58); f.rotation.y = -a; gai.add(f); }
  gai.position.set(1.2, 0, 0); g.add(gai); g.userData.gai = gai;
  g.traverse(o => o.isMesh && (o.castShadow = true));
  return g;
}
// 鼓车：两轮车上立建鼓（汉画像石常见）
export function guChe() {
  const p = [box(1.6, .3, 2.2, 0, 1.0, 0, COL.wood), cyl(.04, .04, 3.2, 0, 2.2, -.2, COL.woodD, 4), paint(new THREE.CylinderGeometry(.55, .55, .7, 12).rotateZ(Math.PI / 2).translate(0, 2.6, -.2), '#6a2a1a'),
    paint(new THREE.TorusGeometry(.75, .06, 5, 14).rotateY(Math.PI / 2).translate(-.95, .78, 0), COL.woodD), paint(new THREE.TorusGeometry(.75, .06, 5, 14).rotateY(Math.PI / 2).translate(.95, .78, 0), COL.woodD),
    box(.1, .1, 2.6, -.3, .9, 1.9, COL.wood), box(.1, .1, 2.6, .3, .9, 1.9, COL.wood), cone(.25, .7, 0, 4.1, -.2, '#c8b890', 5)];
  return merge(p);
}

// ---------- 建筑 ----------
// 夯土：横向夯层纹理
export function rammedTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#a08a68'; x.fillRect(0, 0, 256, 256);
  let s = 3; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let y = 0; y < 256; y += 16) { x.fillStyle = `rgba(60,45,30,${.18 + R() * .12})`; x.fillRect(0, y, 256, 2); x.fillStyle = `rgba(255,240,210,${.05 + R() * .05})`; x.fillRect(0, y + 2, 256, 3); }
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${R() < .5 ? '50,40,28' : '200,180,150'},${R() * .12})`; x.fillRect(R() * 256, R() * 256, 1 + R() * 3, 1 + R() * 2); }
  for (let i = 0; i < 40; i++) { x.fillStyle = 'rgba(40,30,20,.25)'; x.fillRect(R() * 256, R() * 256, 3, 3); } // 夹板孔
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
// 梯形截面的城墙段（夯土墙下宽上窄）
export function wallSeg(len, h, bot, top) {
  const s = new THREE.Shape([new THREE.Vector2(-bot / 2, 0), new THREE.Vector2(bot / 2, 0), new THREE.Vector2(top / 2, h), new THREE.Vector2(-top / 2, h)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2);
  // 夯土纹理坐标：按米铺
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getZ(i) + p.getX(i)) / 8, p.getY(i) / 8);
  return g;
}
// 汉式庑殿顶（四坡），下面是屋身
export function hipRoof(w, d, h, over = .6) {
  const W = w / 2 + over, D = d / 2 + over, r = Math.min(W, D) * .55;
  const v = [-W, 0, -D, W, 0, -D, W, 0, D, -W, 0, D, -(W - r), h, 0, (W - r), h, 0];
  const i = [0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 3, 5, 4, 3, 4, 0];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(i); g.computeVertexNormals();
  return g.toNonIndexed();
}
export function house(w, d, h, wallC = COL.plaster, roofC = COL.tile) {
  return merge([box(w, h, d, 0, h / 2, 0, wallC), box(w + .1, .25, d + .1, 0, .12, 0, COL.earthD), paint(hipRoof(w, d, h * .55).translate(0, h, 0), roofC), box(w * .9, .12, .2, 0, h + h * .55, 0, COL.tile)]);
}
// 多层楼阁（门楼、角楼、阙）：汉代陶楼形制，逐层收分，每层出檐
export function tower(w, d, floors, fh, roofC = COL.tile, baseC = COL.wood) {
  const p = []; let y = 0, ww = w, dd = d;
  for (let i = 0; i < floors; i++) {
    p.push(box(ww, fh, dd, 0, y + fh / 2, 0, i === 0 ? baseC : COL.woodD));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(box(.3, fh, .3, sx * (ww / 2 - .1), y + fh / 2, sz * (dd / 2 - .1), '#2a1a10'));
    y += fh;
    p.push(paint(hipRoof(ww, dd, fh * (i === floors - 1 ? .7 : .35), 1.0).translate(0, y, 0), roofC));
    if (i < floors - 1) { y += fh * .25; ww *= .82; dd *= .82; }
  }
  return merge(p);
}
// 阙：门外两侧的高台式建筑
export function que() { return merge([box(5, 9, 5, 0, 4.5, 0, COL.earth), tower(6, 6, 2, 3, COL.tile, COL.plaster).translate(0, 9, 0), box(3, 6, 3, 4, 3, 0, COL.earth), tower(3.6, 3.6, 1, 2.4).translate(4, 6, 0)]); }
// 帐：汉军营帐为两坡顶的“庐帐”
export function tent(w = 4, d = 5, h = 2.6, c = COL.canvas) {
  const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2);
  return merge([paint(g, c), cyl(.04, .04, h + .6, 0, (h + .6) / 2, d / 2 + .05, COL.woodD, 4), cyl(.04, .04, h + .6, 0, (h + .6) / 2, -d / 2 - .05, COL.woodD, 4)]);
}
// 囷：汉代圆形粮仓（出土陶囷多为圆筒身、攒尖顶）
export function granary(r = 3.2, h = 4.5) { return merge([cyl(r * 1.05, r * 1.1, .6, 0, .3, 0, COL.earthD, 12), cyl(r, r * 1.02, h, 0, h / 2 + .6, 0, COL.plaster, 14), cone(r * 1.3, h * .55, 0, h + .6 + h * .27, 0, COL.thatch, 14), box(.9, 1.4, .1, 0, 1.4, r, COL.woodD)]); }
// 辎车：两轮牛车，车厢装粮袋
export function cart(load = true) {
  const p = [box(1.7, .5, 3.0, 0, 1.15, 0, COL.wood), box(.08, .08, 3.4, -.35, 1.0, 2.6, COL.wood), box(.08, .08, 3.4, .35, 1.0, 2.6, COL.wood),
    paint(new THREE.TorusGeometry(.72, .06, 5, 14).rotateY(Math.PI / 2).translate(-.95, .74, 0), COL.woodD), paint(new THREE.TorusGeometry(.72, .06, 5, 14).rotateY(Math.PI / 2).translate(.95, .74, 0), COL.woodD),
    paint(new THREE.CylinderGeometry(.08, .08, 2.1, 5).rotateZ(Math.PI / 2).translate(0, .74, 0), COL.woodD)];
  if (load) for (let i = 0; i < 6; i++) p.push(paint(new THREE.CapsuleGeometry(.32, .7, 2, 6).rotateZ(Math.PI / 2).translate((i % 2 - .5) * .7, 1.62 + Math.floor(i / 4) * .45, (Math.floor(i / 2) % 3 - 1) * .9), '#b09a70'));
  return merge(p);
}
export function ox() { return merge([box(.8, .8, 1.9, 0, 1.15, 0, '#5a4a3a'), box(.5, .5, .6, 0, 1.25, 1.2, '#5a4a3a'), box(.7, .06, .06, 0, 1.55, 1.3, '#d8ccb0'), ...[[-.25, .6], [.25, .6], [-.25, -.6], [.25, -.6]].map(([x, z]) => box(.15, .8, .15, x, .4, z, '#4a3a2c'))]); }
// 树：杨、榆为主的落叶乔木
export function tree(s = 1) { return merge([cyl(.18 * s, .28 * s, 3.2 * s, 0, 1.6 * s, 0, '#4a3a2a', 5), paint(new THREE.IcosahedronGeometry(2.2 * s, 0).translate(0, 4.4 * s, 0), COL.leaf), paint(new THREE.IcosahedronGeometry(1.6 * s, 0).translate(.9 * s, 5.4 * s, .4 * s), COL.leaf2)]); }
// 栅：营寨木栅的一根
export const stake = () => merge([cyl(.09, .11, 3, 0, 1.5, 0, COL.wood, 5), cone(.1, .3, 0, 3.15, 0, COL.wood, 5)]);
// 鹿角（拒马）
export const abatis = () => merge([cyl(.06, .06, 2.4, 0, .6, 0, COL.woodD, 4).rotateZ(.8), cyl(.06, .06, 2.4, 0, .6, 0, COL.woodD, 4).rotateZ(-.8), cyl(.06, .06, 3, 0, .55, 0, COL.woodD, 4).rotateX(Math.PI / 2)]);
// 云梯车
export function ladder() { const p = [box(2.2, .6, 4, 0, .9, 0, COL.wood)]; for (const x of [-.8, .8]) p.push(paint(new THREE.TorusGeometry(.5, .06, 4, 10).rotateY(Math.PI / 2).translate(x * 1.3, .5, 1.3), COL.woodD), paint(new THREE.TorusGeometry(.5, .06, 4, 10).rotateY(Math.PI / 2).translate(x * 1.3, .5, -1.3), COL.woodD)); const l = []; l.push(box(.12, .12, 11, -.5, 0, 0, COL.wood), box(.12, .12, 11, .5, 0, 0, COL.wood)); for (let i = -5; i < 5.5; i += .5) l.push(box(1, .06, .06, 0, 0, i, COL.wood)); p.push(merge(l).rotateX(-1.0).translate(0, 5.3, -2.6)); return merge(p); }
// 霹雳车（发石车）：汉末为人力拽索抛石机。《说文》“旝，发石也”。形制按宋以前人力砲推想。
export function trebuchetBase() { return merge([box(.3, 6, .3, -1.2, 3, 0, COL.wood), box(.3, 6, .3, 1.2, 3, 0, COL.wood), box(3, .3, .3, 0, 5.9, 0, COL.woodD), box(.3, .3, 4, -1.2, .3, 0, COL.wood), box(.3, .3, 4, 1.2, .3, 0, COL.wood), box(.3, 4.5, .3, -1.2, 2.4, 1.2, COL.wood).rotateX(-.35), box(.3, 4.5, .3, 1.2, 2.4, 1.2, COL.wood).rotateX(-.35)]); }
export function trebuchetArm() { return merge([box(.22, .22, 9, 0, 0, 0, COL.wood).translate(0, 0, 1.2), cyl(.02, .02, 2.5, 0, -1.2, -3.3, '#8a7a60', 3), sph(.3, 0, -2.4, -3.3, '#7a7268')]); }
export function earthTower(h = 14) { // 高橹：木构望楼
  const p = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(cyl(.18, .22, h, sx * 2, h / 2, sz * 2, COL.wood, 5)); for (let y = 3; y < h; y += 3.5) p.push(box(4.4, .15, .15, 0, y, 2, COL.woodD), box(4.4, .15, .15, 0, y, -2, COL.woodD), box(.15, .15, 4.4, 2, y, 0, COL.woodD), box(.15, .15, 4.4, -2, y, 0, COL.woodD));
  p.push(box(5.2, .3, 5.2, 0, h, 0, COL.wood), box(5.2, 1.1, .12, 0, h + .7, 2.55, COL.wood), box(5.2, 1.1, .12, 0, h + .7, -2.55, COL.wood), box(.12, 1.1, 5.2, 2.55, h + .7, 0, COL.wood), box(.12, 1.1, 5.2, -2.55, h + .7, 0, COL.wood), paint(hipRoof(4.6, 4.6, 1.6, .4).translate(0, h + 2.6, 0), COL.thatch));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(cyl(.08, .08, 2, sx * 2.2, h + 1.6, sz * 2.2, COL.wood, 4));
  return merge(p);
}
export const vcMat = (opts = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, ...opts });
// 实例化放置：items = [[x,y,z,yaw,scale]]
export function instances(geo, mat, items, shadow = true) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length)), o = new THREE.Object3D();
  items.forEach((it, i) => { o.position.set(it[0], it[1], it[2]); o.rotation.set(0, it[3] || 0, 0); o.scale.setScalar(it[4] || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.count = items.length; m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; return m;
}
// 卸鞍的马（延津南阪“令騎解鞍放馬”）
export function horseOnly(c = COL.horse) { return merge([box(.56, .62, 1.7, 0, 1.22, 0, c), box(.3, .62, .34, 0, 1.5, .95, c).rotateX(.5).translate(0, -.1, .2), box(.24, .26, .56, 0, .95, 1.45, c), box(.08, .4, .5, 0, 1.6, .85, COL.horse3), ...[[-.18, .62], [.18, .62], [-.18, -.62], [.18, -.62]].map(([x, z]) => box(.13, .95, .15, x, .48, z, c)), cyl(.05, .1, .7, 0, 1.15, -1.05, COL.horse3, 4)]); }
// 随军百姓（白马徙民）：短褐，无甲
export function civilian(c = '#7a6a54') { return merge([box(.13, .7, .15, -.1, .35, 0, '#4a3e30'), box(.13, .7, .15, .1, .35, 0, '#4a3e30'), cyl(.19, .27, .7, 0, .95, 0, c, 6), box(.38, .4, .24, 0, 1.3, 0, c), sph(.11, 0, 1.6, 0, COL.skin), box(.24, .08, .24, 0, 1.72, 0, '#3a3028'), box(.5, .4, .4, 0, 1.3, -.32, '#9a8a68')]); }
// 夜袭乌巢的士卒：人抱束薪
export function carrier(side) { return merge([infantry('dao', side), paint(new THREE.CylinderGeometry(.22, .22, 1.3, 6).rotateZ(Math.PI / 2 - .3).translate(.05, 1.2, .3), '#8a7044')]); }
// 土山：夯土堆成的高台，可在上面立橹射营中
export function mound(r = 32, h = 18) { const g = new THREE.CylinderGeometry(r * .45, r, h, 14, 3); const p = g.attributes.position; let s = 4; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > -h / 2 + .1 && y < h / 2 - .1) { s = s * 16807 % 2147483647; p.setX(i, p.getX(i) * (.92 + .16 * s / 2147483647)); p.setZ(i, p.getZ(i) * (.92 + .16 * ((s * 7) % 2147483647) / 2147483647)); } } g.translate(0, h / 2, 0); return paint(g, '#8e7656'); }
export const stoneGeo = () => new THREE.IcosahedronGeometry(.45, 0);
// 文士/主公便服：长袍、宽袖、进贤冠（画面推想）
export function official(c = '#3a2a22', trim = '#6a1e16') { return merge([cyl(.2, .36, 1.0, 0, .5, 0, c, 8), box(.44, .06, .3, 0, 1.0, 0, trim), box(.42, .45, .26, 0, 1.24, 0, c), box(.13, .5, .16, -.28, 1.18, .04, c), box(.13, .5, .16, .28, 1.18, .04, c), box(.16, .1, .3, 0, 1.44, .02, trim), sph(.11, 0, 1.6, 0, COL.skin), box(.22, .1, .2, 0, 1.73, 0, '#1a1612'), box(.05, .16, .2, 0, 1.83, -.02, '#1a1612')]); }
// 跪坐（汉人席地跪坐）
export function seated(c = '#3a2a22', trim = '#6a1e16', o = {}) { // 跽坐：宽袍、大袖、冠、须
  const hat = o.hat || '#141210', hair = '#1a1612', g = [
    box(1.0, .05, 1.1, 0, .025, 0, o.mat || '#6a5a3a'), // 坐席
    cyl(.34, .46, .34, 0, .2, -.05, c, 10), // 跪坐下摆
    box(.5, .16, .5, 0, .2, .2, c), // 膝
    cyl(.17, .25, .52, 0, .62, -.05, c, 9), // 上身
    box(.07, .5, .03, -.06, .66, .12, trim), box(.07, .5, .03, .06, .66, .12, trim), // 交领
    box(.42, .06, .3, 0, .46, -.02, trim), // 腰带
    sph(.13, 0, 1.0, -.03, COL.skin, 8, 6), // 头
    box(.1, .16, .06, 0, .88, .08, o.beard || hair), // 须
    box(.26, .08, .26, 0, 1.1, -.04, hair), // 髻
    box(.2, .2, .26, 0, 1.2, -.04, hat), box(.22, .04, .3, 0, 1.12, -.04, hat)]; // 冠
  for (const sx of [-1, 1]) g.push(cyl(.08, .19, .46, 0, 0, 0, c, 7).rotateX(1.0).translate(sx * .25, .58, .14), sph(.05, sx * .2, .36, .38, COL.skin));
  return merge(g.filter(Boolean)); }
// 坐着烤火的士卒
export function sitter(side) { const c = side === 'cao' ? '#6a2a20' : '#6a5a38'; return merge([box(.34, .2, .5, 0, .1, .1, '#4a3e30'), box(.4, .5, .26, 0, .45, 0, c), box(.36, .4, .24, 0, .45, 0, '#5a5048'), sph(.11, 0, .82, .02, COL.skin), box(.24, .1, .24, 0, .93, 0, '#3a2a20'), box(.1, .1, .36, -.2, .5, .2, c), box(.1, .1, .36, .2, .5, .2, c)]); }
