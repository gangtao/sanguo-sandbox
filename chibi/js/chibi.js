// Q 版人物、马、道具的几何拼装（顶点色 + 外扩墨线）
import * as THREE from 'three';
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color(), _n = new THREE.Matrix3();
const G = {
  sph: new THREE.SphereGeometry(1, 12, 9), lo: new THREE.SphereGeometry(1, 8, 6), box: new THREE.BoxGeometry(1, 1, 1),
  cone: new THREE.ConeGeometry(1, 1, 10), hemi: new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2),
};
const cyls = {};
const cylG = (rt, rb, seg) => cyls[rt + '_' + rb + '_' + seg] ||= new THREE.CylinderGeometry(rt, rb, 1, seg);
export const INK = 0x2e2824, SKIN = 0xf6d9bd, STEEL = 0x8b9296, WOOD = 0x8a6a48, GOLD = 0xd8b04a, WHITE = 0xf3eee2;

export class B {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  add(g, color, pos, scl, rot) {
    _e.set(rot ? rot[0] : 0, rot ? rot[1] : 0, rot ? rot[2] : 0); _q.setFromEuler(_e);
    _v.set(pos[0], pos[1], pos[2]); typeof scl === 'number' ? _s.set(scl, scl, scl) : _s.set(scl[0], scl[1], scl[2]);
    _m.compose(_v, _q, _s); _n.getNormalMatrix(_m);
    const P = g.attributes.position, N = g.attributes.normal, base = this.p.length / 3;
    const c2 = Array.isArray(color) ? new THREE.Color(color[1]) : null; _c.set(Array.isArray(color) ? color[0] : color);
    for (let i = 0; i < P.count; i++) {
      const ly = P.getY(i);
      _v.fromBufferAttribute(P, i).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); this.n.push(_v.x, _v.y, _v.z);
      if (c2) { const k = Math.min(1, Math.max(0, ly + 0.5)); this.c.push(c2.r + (_c.r - c2.r) * k, c2.g + (_c.g - c2.g) * k, c2.b + (_c.b - c2.b) * k); }
      else this.c.push(_c.r, _c.g, _c.b);
    }
    const I = g.index.array; for (let i = 0; i < I.length; i++) this.i.push(I[i] + base);
    return this;
  }
  sph(c, r, x, y, z, sx = 1, sy = 1, sz = 1, rot) { return this.add(r < 0.12 ? G.lo : G.sph, c, [x, y, z], [r * sx, r * sy, r * sz], rot); }
  cyl(c, rt, rb, h, x, y, z, rot, seg = 10) { return this.add(cylG(rt, rb, seg), c, [x, y, z], [1, h, 1], rot); }
  box(c, w, h, d, x, y, z, rot) { return this.add(G.box, c, [x, y, z], [w, h, d], rot); }
  cone(c, r, h, x, y, z, rot, sz = 1) { return this.add(G.cone, c, [x, y, z], [r, h, r * sz], rot); }
  hemi(c, r, x, y, z, sy = 1, rot) { return this.add(G.hemi, c, [x, y, z], [r, r * sy, r], rot); }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); return g;
  }
}
export const MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
export const MAT2 = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
export function outlineMat(w, color = 0x2a2420) {
  return new THREE.ShaderMaterial({
    uniforms: { w: { value: w }, c: { value: new THREE.Color(color) } }, side: THREE.BackSide,
    vertexShader: `uniform float w; void main(){ vec4 p=vec4(position+normal*w,1.);
      #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*p; }`,
    fragmentShader: `uniform vec3 c; void main(){ gl_FragColor=vec4(c,1.); 
      #include <colorspace_fragment>
    }`,
  });
}
export const OUT_THIN = outlineMat(0.022), OUT_MID = outlineMat(0.035, 0x3a3430);
export function mk(geo, out = OUT_THIN, mat = MAT) {
  const m = new THREE.Mesh(geo, mat); m.castShadow = true;
  if (out) { const o = new THREE.Mesh(geo, out); o.matrixAutoUpdate = false; m.add(o); }
  return m;
}

// ───── 人物设定 ─────
const RED = 0xc9523c, YEL = 0xd8a634, TEAL = 0x3f9c8c;
export const CH = {
  // 曹军（红）
  caocao: { robe: 0xc44a36, hat: 'guan', beard: 'short', cape: 0x8c2b22, sword: 1, brow: 'flat' },
  caocao_h: { robe: 0xc44a36, hat: 'guan', beard: 'short', cape: 0x8c2b22, sword: 1, brow: 'flat', horse: 0x5a4a40 },
  caoren: { robe: 0xb84a34, hat: 'helmet', tass: 0xd8b04a, wp: 'sabre', armor: 1, shield: 1, beard: 'stub' },
  caoren_h: { robe: 0xb84a34, hat: 'helmet', tass: 0xd8b04a, wp: 'spear', armor: 1, beard: 'stub', horse: 0x6a5244, brow: 'angry' },
  xuhuang: { robe: 0xb8452f, hat: 'turban', hatc: WHITE, wp: 'spear', armor: 1, beard: 'short' },
  yuejin: { robe: 0xd0604a, hat: 'helmet', tass: 0xd8b04a, wp: 'sabre', armor: 1, small: 0.86, shield: 1 },
  niujin: { robe: 0xc04a36, hat: 'helmet', tass: 0xc8402e, wp: 'sabre', armor: 1, beard: 'must', brow: 'angry' },
  chenjiao: { robe: 0xa8584a, hat: 'scholar', beard: 'goatee', trim: WHITE },
  officer_cao: { robe: 0xc9523c, hat: 'helmet', tass: 0xc9523c, wp: 'sabre', armor: 1 },
  // 荆州
  liucong: { robe: 0xa89878, hat: 'crown', small: 0.84, trim: 0x6a5a40 },
  fuxun: { robe: 0x7a8a72, hat: 'scholar', beard: 'goateeg' },
  // 刘备一方（青绿）
  liubei: { robe: 0x3f9c8c, hat: 'guan', ears: 1, sword: 1, trim: WHITE, beard: 'must' },
  liubei_h: { robe: 0x3f9c8c, hat: 'guan', ears: 1, sword: 1, trim: WHITE, beard: 'must', horse: 0xb8a890 },
  guanyu: { skin: 0xd4573f, robe: 0x4d9460, hat: 'turban', hatc: 0x3d7a4e, beard: 'long', wp: 'spear', brow: 'angry', horse: 0x9a5236 },
  guanyu_foot: { skin: 0xd4573f, robe: 0x4d9460, hat: 'turban', hatc: 0x3d7a4e, beard: 'long', wp: 'spear', brow: 'angry' },
  zhangfei: { skin: 0xe6b48f, robe: 0x2f6f66, hat: 'turban', hatc: 0x2e2824, beard: 'full', wp: 'spear', brow: 'angry', armor: 1, horse: 0x3a3430, fat: 1.15 },
  zhaoyun: { robe: 0xe9e5da, hat: 'helmet', helm: 0xb8bcc0, tass: 0x3f9c8c, wp: 'spear', armor: 1, horse: 0xeeeae0, trim: 0x3f9c8c },
  zhugeliang: { robe: 0xeae6d6, hat: 'turban', hatc: 0x6fa89c, wp: 'fan', trim: 0x3f9c8c, slim: 0.92 },
  zhugeliang_h: { robe: 0xeae6d6, hat: 'turban', hatc: 0x6fa89c, trim: 0x3f9c8c, slim: 0.92, horse: 0x8a6a50 },
  liuqi: { robe: 0x58ad9c, hat: 'guan', beard: 'must', trim: WHITE, sword: 1 },
  lady: { robe: 0xd9a0a8, hat: 'bun', trim: 0xf3eee2, slim: 0.9, small: 0.92 },
  // 孙权一方（靛蓝）
  sunquan: { robe: 0x3d67ad, hat: 'crown', beard: 'short', bc: 0x6a3f6a, sword: 1, brow: 'flat', trim: 0xd8b04a, cape: 0x27467c },
  zhouyu: { robe: 0x4f7fc8, hat: 'helmet', helm: 0xb8bcc0, tass: 0xc8402e, cape: 0xf1ece0, sword: 1, armor: 1, brow: 'flat' },
  zhouyu_h: { robe: 0x4f7fc8, hat: 'helmet', helm: 0xb8bcc0, tass: 0xc8402e, cape: 0xf1ece0, wp: 'spear', armor: 1, brow: 'flat', horse: 0xe2dccc },
  zhouyu_sick: { robe: 0xf1ece0, hat: 'bun', trim: 0x4f7fc8, sword: 1, brow: 'flat' },
  chengpu: { robe: 0x2f4f8a, hat: 'helmet', tass: 0xf3eee2, beard: 'longw', wp: 'spear', armor: 1 },
  lusu: { robe: 0x7f9cc4, hat: 'scholar', beard: 'must', trim: WHITE },
  zhangzhao: { robe: 0x56658a, hat: 'scholar', beard: 'longw', trim: 0x2e2824 },
  advisor: { robe: 0x6a7fa8, hat: 'scholar', beard: 'goatee' },
  huanggai: { robe: 0x35609e, hat: 'helmet', tass: 0xd8b04a, beard: 'fullw', wp: 'sabre', armor: 1, brow: 'angry' },
  huanggai_wet: { robe: 0x35609e, hat: 'bun', beard: 'fullw', armor: 1, hairc: 0xd9d5ca },
  handang: { robe: 0x3a5a98, hat: 'helmet', tass: 0x3f9c8c, beard: 'short', wp: 'spear', armor: 1 },
  ganning: { robe: 0x4a78c8, hat: 'turban', hatc: 0xc8402e, beard: 'stub', wp: 'sabre', armor: 1, brow: 'angry' },
  lvmeng: { robe: 0x3f6fb8, hat: 'helmet', tass: 0xf3eee2, wp: 'spear', armor: 1 },
  lingtong: { robe: 0x5a8ad0, hat: 'helmet', tass: 0xc8402e, wp: 'sabre', armor: 1 },
  envoy: { robe: 0x8f9cb0, hat: 'scholar', trim: WHITE, small: 0.9 },
  officer: { robe: 0x3d67ad, hat: 'helmet', tass: 0x3d67ad, wp: 'sabre', armor: 1 },
};
const sideRobe = { cao: 0xcf6a52, sun: 0x5a84c8, liu: 0x58ad9c, jing: 0xb8a888 };
const sideDark = { cao: 0xa63d2c, sun: 0x2f4f8a, liu: 0x2f7d70, jing: 0x7a6c54 };

const geoCache = {};
function weaponGeo(kind, col) {
  const key = kind + (col || '');
  if (geoCache[key]) return geoCache[key];
  const b = new B();
  if (kind === 'spear') { b.cyl(WOOD, 0.03, 0.03, 2.3, 0, 0.55, 0, null, 6).cone(STEEL, 0.075, 0.34, 0, 1.86, 0).sph(0xc8402e, 0.085, 0, 1.64, 0, 1, 1.2, 1); }
  else if (kind === 'pike') { b.cyl(WOOD, 0.028, 0.028, 1.9, 0, 0.5, 0, null, 6).cone(STEEL, 0.06, 0.26, 0, 1.56, 0); }
  else if (kind === 'sabre') { b.box(STEEL, 0.07, 0.8, 0.025, 0, 0.5, 0).box(GOLD, 0.16, 0.05, 0.06, 0, 0.1, 0).cyl(INK, 0.03, 0.03, 0.16, 0, 0, 0, null, 6); }
  else if (kind === 'whisk') { b.cyl(0x7a4a2a, 0.028, 0.028, 0.6, 0, 0.2, 0, null, 6).cone(WHITE, 0.13, 0.5, 0, 0.42, 0.12, [2.4, 0, 0]); }
  else if (kind === 'staff') { b.cyl(0x6a4a30, 0.035, 0.04, 1.75, 0, 0.42, 0, null, 6).sph(0x6a4a30, 0.08, 0, 1.3, 0); }
  else if (kind === 'flag') { b.cyl(WOOD, 0.028, 0.028, 2.9, 0, 1.0, 0, null, 6).box(col, 0.03, 0.62, 0.8, 0, 2.05, -0.43).sph(GOLD, 0.06, 0, 2.48, 0); }
  else if (kind === 'canopy') { b.cyl(0x7a2a22, 0.035, 0.035, 3.5, 0, 1.3, 0, null, 6).cone(col, 0.8, 0.34, 0, 3.12, 0).cyl(col, 0.8, 0.8, 0.2, 0, 2.86, 0, null, 12).cyl(GOLD, 0.82, 0.82, 0.05, 0, 2.76, 0, null, 12).sph(GOLD, 0.09, 0, 3.34, 0); }
  else if (kind === 'pick') { b.cyl(WOOD, 0.03, 0.03, 1.0, 0, 0.35, 0, null, 6).box(STEEL, 0.1, 0.1, 0.5, 0, 0.85, 0.1); }
  else if (kind === 'bow') { b.cyl(WOOD, 0.025, 0.025, 0.9, 0, 0.2, 0.05, [0.2, 0, 0], 6); }
  else if (kind === 'fan') { b.cyl(0x7a4a2a, 0.025, 0.025, 0.3, 0, 0.06, 0, null, 6); for (let i = -2; i <= 2; i++) b.sph(WHITE, 0.1, i * 0.085, 0.42 - Math.abs(i) * 0.035, 0, 0.55, 2.3, 0.3, [0, 0, -i * 0.22]); }
  else if (kind === 'baby') { b.sph(0xc8402e, 0.2, 0, 0.02, 0.2, 1, 1.25, 1).sph(SKIN, 0.13, 0, 0.24, 0.22); }
  else if (kind === 'straw') { b.cyl(0xd9c060, 0.26, 0.26, 0.7, 0, 0.9, -0.2, [0, 0, 1.57], 8).cyl(0x8a6a48, 0.27, 0.27, 0.08, 0, 0.9, -0.2, [0, 0, 1.57], 8); }
  else if (kind === 'torch') { b.cyl(WOOD, 0.03, 0.03, 0.9, 0, 0.3, 0, null, 6).sph(0xff7a1e, 0.12, 0, 0.82, 0, 1, 1.5, 1).sph(0xffe070, 0.07, 0, 0.86, 0, 1, 1.5, 1); }
  else if (kind === 'oar') { b.cyl(WOOD, 0.03, 0.03, 1.7, 0, 0.1, 0, null, 6).box(WOOD, 0.14, 0.4, 0.03, 0, -0.75, 0); }
  else if (kind === 'scroll') { b.cyl(0xc9b27a, 0.07, 0.07, 0.4, 0, 0, 0.05, [0, 0, 1.57], 8); }
  return geoCache[key] = b.geo();
}

function partsFor(key, sp) {
  if (geoCache['fig_' + key]) return geoCache['fig_' + key];
  const f = (sp.fat || 1) * (sp.slim || 1), skin = sp.skin || SKIN, robe = sp.robe, dark = sp.trim || new THREE.Color(robe).multiplyScalar(0.62).getHex();
  // 头
  const h = new B();
  h.sph(skin, 0.46, 0, 0.42, 0, 1.04, 0.96, 0.98);
  if (sp.lite) h.sph(INK, 0.055, 0.165, 0.43, 0.425, 1, 1.3, 0.45).sph(INK, 0.055, -0.165, 0.43, 0.425, 1, 1.3, 0.45); // 主将的眼睛、嘴另做，会眨眼、会张嘴
  h.sph(0xe8907c, 0.075, 0.3, 0.3, 0.335, 1, 0.7, 0.4).sph(0xe8907c, 0.075, -0.3, 0.3, 0.335, 1, 0.7, 0.4);
  h.sph(sp.nose || 0xb5604a, sp.nose ? 0.06 : 0.03, 0, sp.nose ? 0.33 : 0.27, 0.455, 1.4, 0.7, 0.6);
  if (sp.brow === 'angry') h.box(INK, 0.17, 0.04, 0.03, 0.16, 0.565, 0.41, [0, 0, 0.5]).box(INK, 0.17, 0.04, 0.03, -0.16, 0.565, 0.41, [0, 0, -0.5]);
  else if (sp.brow === 'flat') h.box(INK, 0.13, 0.028, 0.03, 0.165, 0.56, 0.415, [0, 0, 0.12]).box(INK, 0.13, 0.028, 0.03, -0.165, 0.56, 0.415, [0, 0, -0.12]);
  h.sph(skin, sp.ears ? 0.15 : 0.08, 0.47, sp.ears ? 0.34 : 0.4, 0, 0.6, sp.ears ? 1.5 : 1.1, 0.8).sph(skin, sp.ears ? 0.15 : 0.08, -0.47, sp.ears ? 0.34 : 0.4, 0, 0.6, sp.ears ? 1.5 : 1.1, 0.8);
  const HC = sp.hairc || INK, BC = sp.bc || INK;
  if (!sp.lite) h.sph(HC, 0.47, 0, 0.5, -0.085, 1.04, 0.96, 1);
  const bd = sp.beard;
  if (bd === 'short') h.sph(BC, 0.1, 0, 0.11, 0.37, 1.5, 1, 0.6).sph(BC, 0.05, 0.08, 0.235, 0.45, 1.6, 0.6, 0.5).sph(BC, 0.05, -0.08, 0.235, 0.45, 1.6, 0.6, 0.5);
  else if (bd === 'must') h.sph(INK, 0.05, 0.085, 0.225, 0.45, 1.8, 0.55, 0.5).sph(INK, 0.05, -0.085, 0.225, 0.45, 1.8, 0.55, 0.5);
  else if (bd === 'stub') h.sph(0x4a4038, 0.2, 0, 0.14, 0.3, 1.3, 0.6, 0.7);
  else if (bd === 'full') h.sph(INK, 0.24, 0, 0.12, 0.27, 1.35, 0.75, 0.8).sph(INK, 0.1, 0.3, 0.26, 0.25, 1, 1.4, 1).sph(INK, 0.1, -0.3, 0.26, 0.25, 1, 1.4, 1);
  else if (bd === 'fullw') h.sph(0xe9e5da, 0.24, 0, 0.12, 0.27, 1.35, 0.8, 0.8).sph(0xe9e5da, 0.05, 0.085, 0.225, 0.45, 1.8, 0.55, 0.5).sph(0xe9e5da, 0.05, -0.085, 0.225, 0.45, 1.8, 0.55, 0.5);
  else if (bd === 'goatee' || bd === 'goateeg') h.cone(bd === 'goatee' ? INK : 0x8a8680, 0.09, 0.3, 0, 0.04, 0.38, [Math.PI, 0, 0]).sph(bd === 'goatee' ? INK : 0x8a8680, 0.05, 0.085, 0.23, 0.45, 1.7, 0.55, 0.5).sph(bd === 'goatee' ? INK : 0x8a8680, 0.05, -0.085, 0.23, 0.45, 1.7, 0.55, 0.5);
  else if (bd === 'long' || bd === 'longw') { const c = bd === 'long' ? INK : 0xe9e5da; h.cone(c, 0.2, 0.72, 0, -0.16, 0.37, [Math.PI + 0.12, 0, 0], 0.5).sph(c, 0.06, 0.11, 0.225, 0.44, 1.9, 0.6, 0.5).sph(c, 0.06, -0.11, 0.225, 0.44, 1.9, 0.6, 0.5); }
  const hat = sp.hat;
  if (hat === 'guan') h.box(INK, 0.2, 0.17, 0.2, 0, 0.99, -0.06).cyl(GOLD, 0.025, 0.025, 0.42, 0, 0.99, -0.06, [0, 0, 1.57], 6);
  else if (hat === 'crown') h.cyl(GOLD, 0.19, 0.14, 0.24, 0, 1.0, -0.03, null, 8).sph(0xc8402e, 0.06, 0, 1.15, -0.03).box(GOLD, 0.5, 0.03, 0.03, 0, 1.0, -0.03);
  else if (hat === 'helmet') { h.hemi(sp.helm || 0x7c8387, 0.475, 0, 0.62, -0.03, 0.82).cyl(sp.helm || 0x6a7074, 0.485, 0.5, 0.06, 0, 0.63, -0.03, null, 12).box(0x6a7074, 0.66, 0.3, 0.08, 0, 0.44, -0.44); if (sp.tass) h.cyl(GOLD, 0.03, 0.04, 0.12, 0, 1.04, -0.03, null, 6).sph(sp.tass, 0.1, 0, 1.16, -0.03, 1, 1.3, 1); }
  else if (hat === 'cap') h.hemi(sp.hatc, 0.47, 0, 0.64, -0.04, 0.78).sph(sp.hatc, 0.09, 0, 1.03, -0.05);
  else if (hat === 'turban') h.sph(sp.hatc, 0.43, 0, 0.74, -0.06, 1.08, 0.5, 1.05).sph(sp.hatc, 0.13, 0, 0.98, -0.1).box(sp.hatc, 0.12, 0.3, 0.04, 0.15, 0.6, -0.5, [0.3, 0, 0.2]);
  else if (hat === 'bun') h.sph(HC, 0.15, 0, 0.98, -0.1).cyl(0x8a6a48, 0.02, 0.02, 0.4, 0, 0.98, -0.1, [0, 0, 1.57], 6);
  else if (hat === 'scholar') h.box(INK, 0.24, 0.24, 0.3, 0, 1.0, -0.05, [-0.2, 0, 0]).cyl(0x8a6a48, 0.02, 0.02, 0.44, 0, 0.95, -0.05, [0, 0, 1.57], 6);
  // 躯干
  const t = new B();
  t.cyl(robe, 0.2 * f, 0.37 * f, 0.56, 0, 0.28, 0).sph(robe, 0.2 * f, 0, 0.55, 0, 1, 0.5, 1);
  t.cyl(sp.armor ? 0x5a5550 : dark, 0.3 * f, 0.315 * f, 0.07, 0, 0.27, 0);
  if (sp.armor) t.box(0x777c80, 0.3 * f, 0.2, 0.06, 0, 0.42, 0.21 * f, [-0.28, 0, 0]);
  else t.sph(WHITE, 0.1, 0, 0.5, 0.2 * f, 1.2, 0.8, 0.4);
  if (sp.cape) t.box(sp.cape, 0.66, 0.62, 0.05, 0, 0.3, -0.3, [0.3, 0, 0]).sph(GOLD, 0.05, 0.16, 0.56, 0.16).sph(GOLD, 0.05, -0.16, 0.56, 0.16);
  if (sp.sword) t.box(INK, 0.05, 0.62, 0.05, -0.3 * f, 0.2, 0.12, [0.9, 0, 0.2]).box(GOLD, 0.08, 0.1, 0.08, -0.33 * f, 0.37, 0.36, [0.9, 0, 0.2]);
  const arm = (sgn, shield) => { const a = new B(); a.cyl(robe, 0.085, 0.115, 0.34, 0, -0.17, 0).sph(skin, 0.085, 0, -0.37, 0); if (sp.armor) a.sph(0x777c80, 0.13, 0, -0.02, 0, 1, 0.7, 1); if (shield) a.cyl(sideDark[sp.side] || 0x8c2b22, 0.3, 0.3, 0.05, sgn * 0.08, -0.3, 0.1, [1.57, 0, 0], 10).sph(GOLD, 0.07, sgn * 0.08, -0.3, 0.14); return a; };
  const leg = new B(); leg.cyl(dark, 0.1, 0.1, 0.2, 0, -0.1, 0, null, 8).sph(sp.bare ? skin : INK, 0.115, 0, -0.23, 0.04, 1, 0.55, 1.35);
  let r;
  if (sp.lite) { // 小兵：头、躯干、左臂合一
    const m = new B();
    const tg = t.geo(), hg = h.geo(), ag = arm(-1, sp.shield).geo();
    append(m, tg, 0, 0, 0); append(m, hg, 0, 0.54, 0); append(m, ag, -0.3 * f, 0.48, 0, -0.22);
    const ar = arm(1); if (sp.wp) append(ar, weaponGeo(sp.wp, sp.wpc), 0, -0.37, 0);
    r = { lite: true, body: m.geo(), armR: ar.geo(), leg: leg.geo(), f };
  } else {
    const ey = new B(); for (const sx of [1, -1]) ey.sph(INK, 0.055, sx * 0.165, 0, 0.425, 1, 1.3, 0.45).sph(0xfffdf6, 0.017, sx * 0.165 + 0.016, 0.03, 0.452, 1, 1, 0.5);
    const mo = new B(); mo.sph(0x7a2a22, 1, 0, 0, 0, 0.06, 0.012, 0.02);
    r = { head: h.geo(), eyes: ey.geo(), mouth: mo.geo(), torso: t.geo(), armL: arm(-1, sp.shield).geo(), armR: arm(1).geo(), leg: leg.geo(), f };
  }
  return geoCache['fig_' + key] = r;
}
function append(b, g, x, y, z, rz = 0) {
  const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, base = b.p.length / 3, c = Math.cos(rz), s = Math.sin(rz);
  for (let i = 0; i < P.count; i++) {
    const px = P.getX(i), py = P.getY(i); b.p.push(px * c - py * s + x, px * s + py * c + y, P.getZ(i) + z);
    const nx = N.getX(i), ny = N.getY(i); b.n.push(nx * c - ny * s, nx * s + ny * c, N.getZ(i));
    b.c.push(C.getX(i), C.getY(i), C.getZ(i));
  }
  const I = g.index.array; for (let i = 0; i < I.length; i++) b.i.push(I[i] + base);
}

export function makeFigure(key, over) {
  const sp = over ? { ...CH[key], ...over } : CH[key];
  const ck = over ? key + JSON.stringify(over) : key;
  const P = partsFor(ck, sp), f = P.f;
  const fig = new THREE.Group(), inner = new THREE.Group(), upper = new THREE.Group();
  fig.add(inner); inner.add(upper); upper.position.y = 0.26;
  const o = { fig, inner, upper, sp, key, fall: 0, tilt: 0, mount: null };
  const grp = (x, y, parent) => { const g = new THREE.Group(); g.position.set(x, y, 0); parent.add(g); return g; };
  o.armR = grp(0.3 * f, 0.48, upper); o.legL = grp(-0.14, 0.28, inner); o.legR = grp(0.14, 0.28, inner);
  o.legL.add(mk(P.leg)); o.legR.add(mk(P.leg));
  o.armR.add(mk(P.armR));
  o.wp = new THREE.Group(); o.wp.position.y = -0.37; o.armR.add(o.wp);
  if (P.lite) { upper.add(mk(P.body)); o.head = new THREE.Object3D(); o.armL = new THREE.Object3D(); }
  else {
    upper.add(mk(P.torso)); o.head = grp(0, 0.54, upper); o.head.add(mk(P.head));
    o.eyes = mk(P.eyes, null); o.eyes.position.y = 0.43; o.eyes.castShadow = false; o.head.add(o.eyes);
    const bz = sp.beard === 'full' || sp.beard === 'stub' ? 0.52 : 0.462;
    o.mouth = mk(P.mouth, null); o.mouth.position.set(0, sp.beard === 'full' ? 0.2 : 0.185, bz); o.mouth.castShadow = false; o.head.add(o.mouth);
    o.armL = grp(-0.3 * f, 0.48, upper); o.armL.add(mk(P.armL));
    if (sp.wp) o.wp.add(mk(weaponGeo(sp.wp, sp.wpc)));
  }
  if (sp.small) inner.scale.setScalar(sp.small);
  if (sp.horse) { o.mount = makeHorse(sp.horse, true); fig.add(o.mount.g); inner.position.y = 0.66; }
  fig.userData.o = o;
  return o;
}
export function makeSoldier(side, kind = 'pike', v = 0, horse = 0) {
  const key = 'sol_' + side + kind + v + (horse || '');
  if (!CH[key]) CH[key] = { robe: v ? sideDark[side] : sideRobe[side], side, lite: 1, hat: side === 'cao' || side === 'jing' ? 'helmet' : 'cap', hatc: sideDark[side], helm: side === 'cao' ? 0x8a8478 : side === 'jing' ? 0x9a9488 : undefined, wp: kind === 'none' ? null : kind === 'shield' ? 'sabre' : kind, shield: kind === 'shield', wpc: SIDE_FLAG[side], horse: horse || undefined };
  return makeFigure(key);
}
const SIDE_FLAG = { cao: 0xc9523c, sun: 0x3d67ad, liu: 0x3f9c8c, jing: 0x9a8a6c };

export function makeHorse(col, saddle) {
  const key = 'horse' + col + (saddle ? 1 : 0);
  let P = geoCache[key];
  if (!P) {
    const dk = new THREE.Color(col).multiplyScalar(0.55).getHex();
    const b = new B(); b.sph(col, 1, 0, 0.62, -0.05, 0.36, 0.36, 0.66).sph(dk, 0.14, 0, 0.6, -0.72, 0.7, 1.7, 0.8);
    const h = new B(); h.cyl(col, 0.15, 0.2, 0.5, 0, 0.2, 0.1, [0.5, 0, 0], 8).sph(col, 1, 0, 0.5, 0.28, 0.2, 0.22, 0.3).sph(0xe9d8c0, 1, 0, 0.44, 0.5, 0.14, 0.14, 0.16)
      .sph(INK, 0.04, 0.17, 0.56, 0.36).sph(INK, 0.04, -0.17, 0.56, 0.36).cone(col, 0.06, 0.16, 0.1, 0.74, 0.2).cone(col, 0.06, 0.16, -0.1, 0.74, 0.2).box(dk, 0.07, 0.5, 0.12, 0, 0.36, -0.03, [0.5, 0, 0]);
    const l = new B(); l.cyl(col, 0.085, 0.075, 0.36, 0, -0.18, 0, null, 6).cyl(INK, 0.085, 0.09, 0.09, 0, -0.38, 0, null, 6);
    const sd = new B(); sd.box(0x8c2b22, 0.76, 0.06, 0.5, 0, 0.94, -0.05).box(GOLD, 0.78, 0.03, 0.06, 0, 0.93, 0.2);
    P = geoCache[key] = { body: b.geo(), head: h.geo(), leg: l.geo(), sd: sd.geo() };
  }
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  body.add(mk(P.body)); const head = new THREE.Group(); head.position.set(0, 0.72, 0.46); head.add(mk(P.head)); body.add(head);
  const legs = [[0.2, 0.36], [-0.2, 0.36], [0.2, -0.42], [-0.2, -0.42]].map(([x, z]) => { const L = new THREE.Group(); L.position.set(x, 0.44, z); L.add(mk(P.leg)); g.add(L); return L; });
  const sad = mk(P.sd); body.add(sad); sad.visible = !!saddle;
  return { g, body, head, legs, sad };
}
export function poseHorse(h, name, t, ph = 0) {
  const s = Math.sin(t * 13 + ph);
  if (name === 'gallop') { h.legs[0].rotation.x = s * 0.9; h.legs[1].rotation.x = s * 0.7 - 0.2; h.legs[2].rotation.x = -s * 0.9; h.legs[3].rotation.x = -s * 0.7 + 0.2; h.body.position.y = Math.abs(s) * 0.08; h.body.rotation.x = s * 0.07; h.head.rotation.x = 0.1; }
  else if (name === 'walk') { const w = Math.sin(t * 7 + ph); h.legs[0].rotation.x = w * 0.5; h.legs[1].rotation.x = -w * 0.5; h.legs[2].rotation.x = -w * 0.5; h.legs[3].rotation.x = w * 0.5; h.body.position.y = Math.abs(w) * 0.03; h.body.rotation.x = 0; h.head.rotation.x = 0; }
  else { for (const L of h.legs) L.rotation.x = 0; h.body.position.y = 0; h.body.rotation.x = 0; h.head.rotation.x = name === 'graze' ? 1.25 + 0.12 * Math.sin(t * 3 + ph) : 0.04 * Math.sin(t * 1.5 + ph); }
}

// 姿态
export function pose(o, name, t, ph = 0) {
  const { inner, upper, head, armL, armR, legL, legR, wp } = o;
  let mo = 0, sq = 1, uy = 0.26, ux = 0, hx = 0, hz = 0, alx = 0, arx = 0, alz = -0.22, arz = 0.22, llx = 0, lrx = 0, wx = null, iy = 0, llz = 0, lrz = 0, lean = 0;
  const s = Math.sin(t * 9 + ph);
  switch (name) {
    case 'walk': llx = s * 0.7; lrx = -s * 0.7; alx = -s * 0.5; arx = s * 0.25; iy = Math.abs(s) * 0.06; break;
    case 'run': { const r = Math.sin(t * 15 + ph); llx = r; lrx = -r; alx = -r * 0.8; arx = r * 0.5 - 0.3; ux = 0.28; iy = Math.abs(r) * 0.09; break; }
    case 'fight': { mo = 0.7; const a = Math.sin(t * 10 + ph); arx = -1.25 + 0.55 * a; wx = -arx + 1.5; ux = 0.14 + 0.1 * a; llx = 0.4; lrx = -0.4; alx = -0.5; break; }
    case 'guard': arx = -1.1; wx = -arx + 1.45; llx = 0.3; lrx = -0.3; break;
    case 'sit': uy = 0.13; llx = lrx = -1.5; llz = -0.25; lrz = 0.25; alx = arx = -0.35; hx = 0.03 * s; break;
    case 'sitwave': mo = 0.5 + 0.5 * Math.sin(t * 11); uy = 0.13; llx = lrx = -1.5; llz = -0.25; lrz = 0.25; alx = -0.35; arx = -1.3; arz = 0.4 + 0.45 * Math.sin(t * 6); wx = 1.2 + 0.4 * Math.sin(t * 6); hz = -0.1; break;
    case 'sitpoint': mo = 0.5 + 0.5 * Math.sin(t * 11 + ph); uy = 0.13; llx = lrx = -1.5; llz = -0.25; lrz = 0.25; alx = -0.9 + 0.25 * Math.sin(t * 5); arx = -1.5 + 0.15 * Math.sin(t * 4); hx = 0.05 * s; break;
    case 'sitnod': uy = 0.13; llx = lrx = -1.5; llz = -0.25; lrz = 0.25; alx = arx = -0.5; ux = 0.18; hx = 0.12 + 0.1 * Math.sin(t * 5); break;
    case 'kneel': uy = 0.17; llx = lrx = 1.5; ux = 0.12; alx = arx = -1.05; alz = 0.25; arz = -0.25; hx = -0.12; break;
    case 'bow': ux = 0.36 + 0.06 * Math.sin(t * 3); alx = arx = -1.15; alz = 0.3; arz = -0.3; hx = 0.08; break;
    case 'laugh': { mo = 1.5; sq = 0.3; const l = Math.sin(t * 15); hx = -0.2 + 0.07 * l; uy += 0.025 * l; alz = -1.0; arz = 1.0; alx = arx = -0.3; ux = -0.12; break; }
    case 'point': mo = 0.45 + 0.45 * Math.sin(t * 10 + ph); arx = -1.5 + 0.08 * Math.sin(t * 6); alx = -0.2; ux = 0.08; break;
    case 'talk': mo = 0.5 + 0.5 * Math.sin(t * 11 + ph); alx = -0.9 + 0.3 * Math.sin(t * 5); arx = -0.5 + 0.2 * Math.sin(t * 5 + 1); hx = 0.06 * Math.sin(t * 6); ux = 0.2; wx = -arx; break;
    case 'strike': { mo = 0.9; const c = (t * 1.5) % 1; arx = c < 0.65 ? -0.7 - 2.0 * (c / 0.65) : -2.7 + 2.1 * ((c - 0.65) / 0.35); wx = -arx; ux = c < 0.65 ? -0.05 : 0.3; alx = -0.6; hx = c < 0.65 ? -0.15 : 0.2; break; }
    case 'wave': mo = 0.5 + 0.5 * Math.sin(t * 11 + ph); arx = -1.2; arz = 0.5 + 0.5 * Math.sin(t * 6); hz = 0.12; alx = -0.3; wx = 1.2 + 0.4 * Math.sin(t * 6); break;
    case 'crouch': uy = 0.12; llx = -1.3; lrx = 1.2; ux = 0.4; alx = -2.7; alz = 0.5; arx = -0.6; hx = 0.25; iy = 0.01 * s; break;
    case 'dig': arx = -1.7 + 0.9 * Math.sin(t * 7 + ph); wx = 0.5; ux = 0.3 + 0.12 * Math.sin(t * 7 + ph); alx = -0.8; break;
    case 'throw': { const c = (t * 1.25 + ph) % 1; arx = c < 0.5 ? -0.4 - 2.2 * (c / 0.5) : -2.6 + 1.9 * Math.min(1, (c - 0.5) / 0.2); ux = c < 0.5 ? -0.08 : 0.2; alx = -0.5; break; }
    case 'cheer': mo = 1.2; alx = arx = -2.8 + 0.2 * s; iy = Math.abs(s) * 0.12; wx = 2.8; break;
    case 'shoot': alx = -1.5; arx = -1.3 + 0.2 * Math.sin(t * 8 + ph); wx = 1.3; break;
    case 'grab': ux = 0.5 + 0.1 * s; alx = arx = -1.2 + 0.4 * s; break;
    case 'ride': llz = -0.95; lrz = 0.95; llx = lrx = -0.3; break;
    case 'ridefight': { mo = 0.7; const a = Math.sin(t * 10 + ph); llz = -0.95; lrz = 0.95; llx = lrx = -0.3; arx = -1.25 + 0.5 * a; wx = -arx + 1.5; ux = 0.12; break; }
    default: hx = 0.03 * Math.sin(t * 2 + ph); uy += 0.012 * Math.sin(t * 2.4 + ph);
  }
  if (o.mount && !o.unmounted && name !== 'ride' && name !== 'ridefight') { llz = -0.95; lrz = 0.95; llx = lrx = -0.3; }
  if (o.eyes) { // 眨眼：两三秒一次；笑的时候眯眼
    const bl = ((t * 0.37 + ph * 0.61) % 1) < 0.04 || o.fall > 0.5 ? 0.12 : sq; o.eyes.scale.y = bl; o.mouth.scale.set(1 + 0.25 * mo, 1 + 5.5 * mo, 1);
  }
  upper.position.y = uy; upper.rotation.x = ux; head.rotation.x = hx; head.rotation.z = hz;
  armL.rotation.set(alx, 0, alz); armR.rotation.set(arx, 0, arz); legL.rotation.set(llx, 0, llz); legR.rotation.set(lrx, 0, lrz);
  wp.rotation.x = wx === null ? -arx : wx; wp.rotation.z = -arz;
  const fl = o.fall;
  inner.rotation.set(-o.tilt * (1 - fl) + lean, 0, fl * 1.5);
  inner.position.y = (o.mount && !o.unmounted ? 0.66 : 0) * (1 - fl) + iy + fl * 0.3;
  inner.position.x = fl * 0.5;
  if (o.mount) { o.mount.g.rotation.x = -o.tilt; inner.position.z = o.unmounted ? 0 : -Math.sin(o.tilt) * 0.66 * (1 - fl); }
}
