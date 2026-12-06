// 写意 Q 版人物和水墨材质：取自三维《西游记》圆形版（同一作者的项目），改成 ES 模块
import * as THREE from 'three';
// ============ 基础工具 ============
const V3 = THREE.Vector3, V2 = THREE.Vector2, M4 = THREE.Matrix4, Group = THREE.Group, Mesh = THREE.Mesh;
const PI = Math.PI, TAU = PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = t => t * t * (3 - 2 * t);
function RNG(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function hash2(x, y) { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi; const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf); return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v); }
function fbm(x, y, o = 4) { let a = .5, s = 0, n = 0; for (let i = 0; i < o; i++) { s += a * vnoise(x, y); n += a; x *= 2.03; y *= 2.03; a *= .5; } return s / n; }
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _v = new V3(), _s = new V3(), _c = new THREE.Color();
function TR(x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) { return new M4().compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(sx, sy, sz)); }

// ============ 手绘贴图 ============
function cv(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); fn(g, w, h); return c; }
function mkTex(c, rep = true) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; }
// 在 S×S 方块里画，可拼接：每笔画九份
function wrap9(g, S, fn) { for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) { g.save(); g.translate(ox * S, oy * S); fn(); g.restore(); } }
function inkStroke(g, S, pts, w, style) { g.strokeStyle = style; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; wrap9(g, S, () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke(); }); }
function mottle(g, S, seed, amt, rgb = '60,52,44') { const im = g.getImageData(0, 0, S, S), d = im.data; const c = rgb.split(',').map(Number); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S * TAU, v = y / S * TAU; const n = fbm(Math.cos(u) * 1.3 + seed + Math.sin(v) * 1.1, Math.sin(u) * 1.3 + Math.cos(v) * 1.1 + seed * 2, 4); const a = clamp((n - .38) * 2.2) * amt; const i = (y * S + x) * 4; d[i] = lerp(d[i], c[0], a); d[i + 1] = lerp(d[i + 1], c[1], a); d[i + 2] = lerp(d[i + 2], c[2], a); } g.putImageData(im, 0, 0); }
const PAINT = {
  white(g, S) { g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); },
  // 淡彩晕染：斑驳，下摆积色
  wash(g, S) { const gr = g.createLinearGradient(0, 0, 0, S); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.55, '#f1efec'); gr.addColorStop(1, '#cfcac6'); g.fillStyle = gr; g.fillRect(0, 0, S, S); mottle(g, S, 3, .30, '120,112,110'); const r = RNG(5); for (let i = 0; i < 26; i++) { const x = r() * S, y = r() * S; inkStroke(g, S, [[x, y], [x + (r() - .5) * 30, y + 20 + r() * 40]], 2 + r() * 5, `rgba(255,255,255,${.10 + r() * .16})`); } },
  // 披麻皴山石
  rock(g, S) { g.fillStyle = '#f5f2ec'; g.fillRect(0, 0, S, S); mottle(g, S, 11, .32, '110,104,96'); const r = RNG(7); for (let i = 0; i < 230; i++) { let x = r() * S, y = r() * S; const len = 18 + r() * 64, pts = [[x, y]]; for (let k = 0; k < 4; k++) { x += (r() - .5) * 9; y += len / 4; pts.push([x, y]); } inkStroke(g, S, pts, .5 + r() * r() * 3.2, `rgba(38,36,34,${.06 + r() * .24})`); } for (let i = 0; i < 90; i++) { const x = r() * S, y = r() * S; g.fillStyle = `rgba(30,34,30,${.12 + r() * .3})`; g.beginPath(); g.ellipse(x, y, 1 + r() * 2.5, .8 + r() * 1.6, r() * 3, 0, TAU); g.fill(); } },
  // 筒瓦
  tile(g, S) { g.fillStyle = '#ecebe8'; g.fillRect(0, 0, S, S); const n = 8, w = S / n; for (let i = 0; i < n; i++) { const gr = g.createLinearGradient(i * w, 0, i * w + w, 0); gr.addColorStop(0, 'rgba(30,30,34,.55)'); gr.addColorStop(.22, 'rgba(255,255,255,0)'); gr.addColorStop(.7, 'rgba(60,60,64,.10)'); gr.addColorStop(1, 'rgba(30,30,34,.5)'); g.fillStyle = gr; g.fillRect(i * w, 0, w, S); } const r = RNG(3); for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { g.strokeStyle = `rgba(30,28,30,${.35 + r() * .3})`; g.lineWidth = 1.2 + r(); g.beginPath(); g.arc(i * w + w / 2, j * S / 4 + 4, w * .42, .15, PI - .15); g.stroke(); } mottle(g, S, 21, .16); },
  // 石阶/砖
  stone(g, S) { g.fillStyle = '#eeebe4'; g.fillRect(0, 0, S, S); mottle(g, S, 31, .26, '120,115,108'); const r = RNG(9), rows = 4; for (let j = 0; j < rows; j++) { const y = j * S / rows; inkStroke(g, S, [[0, y + r() * 2], [S * .5, y + r() * 2 - 1], [S, y + r() * 2]], 1.4 + r(), 'rgba(40,38,36,.55)'); for (let i = 0; i < 3; i++) { const x = (i + (j % 2) * .5) * S / 3 + r() * 4; inkStroke(g, S, [[x, y], [x + r() * 2 - 1, y + S / rows]], 1 + r(), 'rgba(40,38,36,.4)'); } } for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(50,48,44,${r() * .25})`; g.fillRect(r() * S, r() * S, 1 + r() * 2, 1 + r() * 2); } },
  // 树皮
  bark(g, S) { g.fillStyle = '#e4dbd0'; g.fillRect(0, 0, S, S); const r = RNG(13); for (let i = 0; i < 120; i++) { let x = r() * S, y = r() * S; const pts = [[x, y]]; for (let k = 0; k < 5; k++) { x += (r() - .5) * 7; y += 8 + r() * 14; pts.push([x, y]); } inkStroke(g, S, pts, .8 + r() * 2.6, `rgba(34,26,20,${.15 + r() * .4})`); } for (let i = 0; i < 9; i++) { const x = r() * S, y = r() * S; g.strokeStyle = 'rgba(30,22,18,.5)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, 4 + r() * 5, 6 + r() * 7, 0, 0, TAU); g.stroke(); } },
  // 地面：淡斑驳加草点
  ground(g, S) { g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, S, S); mottle(g, S, 41, .30, '128,128,104'); const r = RNG(17); for (let i = 0; i < 150; i++) { const x = r() * S, y = r() * S; inkStroke(g, S, [[x, y], [x + (r() - .5) * 4, y - 3 - r() * 5]], .7 + r(), `rgba(50,62,44,${.12 + r() * .25})`); } },
  // 毛
  fur(g, S) { g.fillStyle = '#f4efe8'; g.fillRect(0, 0, S, S); const r = RNG(19); for (let i = 0; i < 420; i++) { const x = r() * S, y = r() * S, l = 5 + r() * 12; inkStroke(g, S, [[x, y], [x + (r() - .5) * 5, y + l]], .6 + r() * 1.3, `rgba(40,28,18,${.10 + r() * .28})`); } },
  // 锦斓袈裟：红底金线
  kasaya(g, S) { g.fillStyle = '#c63a2c'; g.fillRect(0, 0, S, S); mottle(g, S, 51, .35, '140,30,28'); const n = 4, w = S / n; g.lineCap = 'butt'; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + (j % 2) * .5) * w, y = j * w; for (const [lw, st] of [[5.5, '#8a5a12'], [3.2, '#f2c94a'], [1, '#fff3b0']]) { g.strokeStyle = st; g.lineWidth = lw * S / 256; wrap9(g, S, () => { g.strokeRect(x + 3, y + 3, w - 6, w - 6); }); } g.fillStyle = '#f2c94a'; wrap9(g, S, () => { g.beginPath(); g.arc(x + w / 2, y + w / 2, 3.2 * S / 256, 0, TAU); g.fill(); }); } },
  // 虎皮
  tiger(g, S) { g.fillStyle = '#e6a63c'; g.fillRect(0, 0, S, S); mottle(g, S, 61, .3, '190,110,30'); const r = RNG(23); for (let i = 0; i < 26; i++) { let x = r() * S, y = r() * S; const pts = [[x, y]]; for (let k = 0; k < 4; k++) { x += 9 + r() * 12; y += (r() - .5) * 14; pts.push([x, y]); } inkStroke(g, S, pts, 3 + r() * 5, 'rgba(28,20,14,.9)'); } },
  // 鳞
  scale(g, S) { g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, S, S); const n = 7, w = S / n; for (let j = 0; j <= n * 2; j++) for (let i = -1; i <= n; i++) { g.strokeStyle = 'rgba(30,40,46,.5)'; g.lineWidth = 1.6; g.beginPath(); g.arc((i + (j % 2) * .5) * w + w / 2, j * w / 2, w * .5, .1, PI - .1); g.stroke(); } },
  // 甲片
  armor(g, S) { g.fillStyle = '#f3f0e6'; g.fillRect(0, 0, S, S); const n = 6, w = S / n; for (let j = 0; j < n; j++) for (let i = -1; i <= n; i++) { const x = (i + (j % 2) * .5) * w, y = j * w; g.strokeStyle = 'rgba(40,34,24,.6)'; g.lineWidth = 1.6; g.strokeRect(x + 2, y + 2, w - 4, w - 3); g.fillStyle = 'rgba(40,34,24,.35)'; g.beginPath(); g.arc(x + w / 2, y + w * .3, 2.2, 0, TAU); g.fill(); } mottle(g, S, 71, .15); },
  // 羽
  feather(g, S) { g.fillStyle = '#f6f4f0'; g.fillRect(0, 0, S, S); const r = RNG(29); for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) { const x = (i + (j % 2) * .5) * S / 6, y = j * S / 7; g.strokeStyle = 'rgba(40,36,30,.45)'; g.lineWidth = 1.4; wrap9(g, S, () => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + S / 12, y + S / 5, x + S / 6, y); g.stroke(); g.beginPath(); g.moveTo(x + S / 12, y); g.lineTo(x + S / 12, y + S / 9); g.stroke(); }); } },
};
const T = {};
for (const k of ['rock', 'tile', 'stone', 'bark', 'ground', 'wash', 'fur', 'scale']) T[k] = mkTex(cv(256, 256, g => PAINT[k](g, 256)));

// ============ 图集（人物用一张贴图）============
const AT = 2048, TN = 10, TS = AT / TN;
const atlasCv = cv(AT, AT, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, AT, AT); });
const atlasG = atlasCv.getContext('2d');
let atlasN = 0; const atlasKey = {};
function atlasTile(key, fn) { if (key in atlasKey) return atlasKey[key]; const i = atlasN++; const c = cv(256, 256, g => fn(g, 256)); atlasG.drawImage(c, (i % TN) * TS, (i / TN | 0) * TS, TS, TS); atlasKey[key] = i; if (i >= TN * TN) console.error('atlas full'); return i; }
const TL = {}; for (const k of ['white', 'wash', 'fur', 'kasaya', 'tiger', 'scale', 'armor', 'feather']) TL[k] = atlasTile(k, PAINT[k]);
const atlasTex = mkTex(atlasCv, false);

// ============ 材质 ============
const gradTex = (() => { const t = new THREE.DataTexture(new Uint8Array([96, 150, 208, 255]), 4, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
// alpha 通道写入类别：1 景物 .75 山峰 .5 人物 .25 光焰水
function mask(mat, m) { mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=' + m.toFixed(2) + ';'); }; mat.customProgramCacheKey = () => 'mask' + m; return mat; }
function keepA(mat) { mat.transparent = true; mat.depthWrite = false; mat.blending = THREE.CustomBlending; mat.blendSrc = THREE.SrcAlphaFactor; mat.blendDst = THREE.OneMinusSrcAlphaFactor; mat.blendSrcAlpha = THREE.ZeroFactor; mat.blendDstAlpha = THREE.OneFactor; return mat; }
const MAT = {};
function toon(key, map, m, extra = {}) { MAT[key] = mask(new THREE.MeshToonMaterial(Object.assign({ vertexColors: true, map, gradientMap: gradTex }, extra)), m); }
toon('plain', null, 1); toon('plain2', null, 1, { side: THREE.DoubleSide });
toon('wash', T.wash, 1, { side: THREE.DoubleSide }); toon('rock', T.rock, 1); toon('peak', T.rock, .75);
toon('tile', T.tile, 1, { side: THREE.DoubleSide }); toon('stone', T.stone, 1); toon('bark', T.bark, 1); toon('ground', T.ground, 1);
toon('leaf', T.fur, 1); toon('scale', T.scale, 1);
toon('cloud', null, 1, { emissive: 0x9a9a98 });
toon('char', atlasTex, .5, { side: THREE.DoubleSide });
MAT.glow = mask(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), .25);
MAT.crystal = mask(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: gradTex, emissive: 0x4a6a70, map: T.wash }), 1);

// ============ 几何 ============
const sph = (r, w = 12, h = 9) => new THREE.SphereGeometry(r, w, h);
const capG = (r, ang, w = 14) => new THREE.SphereGeometry(r, w, 6, 0, TAU, 0, ang);
const cyl = (rt, rb, h, s = 10, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const tor = (R, r, arc = TAU, s = 16) => new THREE.TorusGeometry(R, r, 6, s, arc);
const con = (r, h, s = 8) => new THREE.ConeGeometry(r, h, s);
const lat = (pts, s = 14, p0 = 0, pl = TAU) => new THREE.LatheGeometry(pts.map(p => new V2(p[0], p[1])), s, p0, pl);
const tub = (pts, r, s = 5, n = 0) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2]))), n || pts.length * 4, r, s, false);
function uvScale(g, su, sv) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * su, u.getY(i) * sv); return g; }

// 合并几何：带顶点色；raw=true 保留重复 UV，否则映射进图集格子
class GB {
  constructor(raw = false) { this.raw = raw; this.vp = []; this.vn = []; this.vu = []; this.vc = []; }
  add(g, col = 0xffffff, tile = 0, m = null) {
    if (g.index) g = g.toNonIndexed(); if (m) g.applyMatrix4(m);
    const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv ? g.attributes.uv.array : null, C = g.attributes.color ? g.attributes.color.array : null;
    _c.set(col); const n = P.length / 3, tx = tile % TN, ty = tile / TN | 0, pad = .07;
    for (let i = 0; i < n; i++) {
      this.vp.push(P[3 * i], P[3 * i + 1], P[3 * i + 2]); this.vn.push(N[3 * i], N[3 * i + 1], N[3 * i + 2]);
      let x = U ? U[2 * i] : .5, y = U ? U[2 * i + 1] : .5;
      if (this.raw) this.vu.push(x, y); else { x = clamp(x); y = clamp(y); this.vu.push((tx + pad + x * (1 - 2 * pad)) / TN, 1 - (ty + pad + (1 - y) * (1 - 2 * pad)) / TN); }
      if (C) this.vc.push(C[3 * i] * _c.r, C[3 * i + 1] * _c.g, C[3 * i + 2] * _c.b); else this.vc.push(_c.r, _c.g, _c.b);
    }
    g.dispose(); return this;
  }
  _m(x, y, z, o) { const s = o && o.s || [1, 1, 1], r = o && o.r || [0, 0, 0]; return TR(x, y, z, s[0], s[1], s[2], r[0], r[1], r[2]); }
  s(r, col, x = 0, y = 0, z = 0, o) { return this.add(sph(r, o && o.w || 12, o && o.h || 9), col, o && o.t || 0, this._m(x, y, z, o)); }
  c(rt, rb, h, col, x = 0, y = 0, z = 0, o) { return this.add(cyl(rt, rb, h, o && o.seg || 10), col, o && o.t || 0, this._m(x, y, z, o)); }
  b(w, h, d, col, x = 0, y = 0, z = 0, o) { return this.add(box(w, h, d), col, o && o.t || 0, this._m(x, y, z, o)); }
  k(r, h, col, x = 0, y = 0, z = 0, o) { return this.add(con(r, h, o && o.seg || 8), col, o && o.t || 0, this._m(x, y, z, o)); }
  t(R, r, col, x = 0, y = 0, z = 0, o) { return this.add(tor(R, r, o && o.arc || TAU), col, o && o.t || 0, this._m(x, y, z, o)); }
  l(pts, col, x = 0, y = 0, z = 0, o) { return this.add(lat(pts, o && o.seg || 14, o && o.p0 || 0, o && o.pl || TAU), col, o && o.t || 0, this._m(x, y, z, o)); }
  tb(pts, r, col, o) { return this.add(tub(pts, r), col, o && o.t || 0, o && (o.s || o.r) ? this._m(0, 0, 0, o) : null); }
  get empty() { return this.vp.length === 0; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.vp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.vn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.vu, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.vc, 3)); this.vp = this.vn = this.vu = this.vc = null; return g; }
  mesh(key = 'char', shadow = true) { const m = new Mesh(this.geo(), MAT[key]); m.castShadow = shadow; m.receiveShadow = true; return m; }
}
// 静态景物批：按材质分桶
class Batch {
  constructor() { this.b = {}; this.items = []; }
  get(key) { return this.b[key] || (this.b[key] = new GB(true)); }
  // 景物先记下来，等情节走位算过以后再合并：挡路、挡镜头的装饰（石头、树、散景山）在 build 前被剔掉
  build(parent) { for (const it of this.items) if (!grpCut(it.grp)) this.get(it.key).add(it.g, it.col, 0, it.m); this.items = []; for (const k in this.b) { if (this.b[k].empty) continue; const m = this.b[k].mesh(k); if (k === 'glow' || k === 'cloud') m.castShadow = false; parent.add(m); } this.b = {}; }
}

// ============ 写意 Q 版人物 ============
const SKIN = 0xf6dcc4, INK = 0x2a2624, GOLD = 0xe2b23a, RED = 0xc8402f, WHITE = 0xf7f4ec;
// ---- 脸：几笔墨点短线 ----
function drawFace(g, S, f) {
  const X = v => v * S, ink = f.dark ? '#f1e8d4' : '#1a1512';
  g.fillStyle = f.bg || '#fff'; g.fillRect(0, 0, S, S);
  const ey = f.ey || .535, ex = f.ex || .115, my = f.my || .69;
  g.lineCap = 'round'; g.lineJoin = 'round';
  const el = (x, y, rx, ry, fill, stroke, lw) => { g.beginPath(); g.ellipse(X(x), X(y), X(rx), X(ry), 0, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = X(lw || .012); g.stroke(); } };
  const ln = (pts, lw, st) => { g.strokeStyle = st || ink; g.lineWidth = X(lw); g.beginPath(); g.moveTo(X(pts[0]), X(pts[1])); if (pts.length === 6) g.quadraticCurveTo(X(pts[2]), X(pts[3]), X(pts[4]), X(pts[5])); else g.lineTo(X(pts[2]), X(pts[3])); g.stroke(); };
  if (f.patch) { g.fillStyle = f.patch; g.beginPath(); g.moveTo(X(.5), X(.40)); g.bezierCurveTo(X(.57), X(.29), X(.77), X(.35), X(.74), X(.55)); g.bezierCurveTo(X(.72), X(.72), X(.59), X(.84), X(.5), X(.86)); g.bezierCurveTo(X(.41), X(.84), X(.28), X(.72), X(.26), X(.55)); g.bezierCurveTo(X(.23), X(.35), X(.43), X(.29), X(.5), X(.40)); g.fill(); g.strokeStyle = 'rgba(60,30,10,.35)'; g.lineWidth = X(.008); g.stroke(); }
  if (f.muzzle) el(.5, .705, .17, .125, f.muzzle);
  if (f.stubble) { g.fillStyle = f.stubble; g.beginPath(); g.moveTo(X(.14), X(.56)); g.quadraticCurveTo(X(.2), X(.74), X(.36), X(.66)); g.quadraticCurveTo(X(.5), X(.6), X(.64), X(.66)); g.quadraticCurveTo(X(.8), X(.74), X(.86), X(.56)); g.lineTo(X(.9), X(1)); g.lineTo(X(.1), X(1)); g.fill(); el(.5, my + .012, .075, .04, '#fff'); }
  if (f.stripes) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) ln([.5 + s * .36, .5 + k * .08, .5 + s * .3, .53 + k * .08, .5 + s * .24, .52 + k * .08], .018);
  if (f.blush) for (const s of [-1, 1]) { const gr = g.createRadialGradient(X(.5 + s * (ex + .09)), X(ey + .10), 0, X(.5 + s * (ex + .09)), X(ey + .10), X(.075)); gr.addColorStop(0, 'rgba(228,104,84,.55)'); gr.addColorStop(1, 'rgba(228,104,84,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S); }
  for (const s of [-1, 1]) {
    const x = .5 + s * ex;
    switch (f.eye || 'dot') {
      case 'dot': el(x, ey, .023, .029, ink); break;
      case 'smile': g.strokeStyle = ink; g.lineWidth = X(.017); g.beginPath(); g.arc(X(x), X(ey + .018), X(.032), PI * 1.15, PI * 1.85); g.stroke(); break;
      case 'kind': g.strokeStyle = ink; g.lineWidth = X(.015); g.beginPath(); g.arc(X(x), X(ey - .022), X(.036), PI * .18, PI * .82); g.stroke(); break;
      case 'line': ln([x - .03, ey, x + .03, ey], .017); break;
      case 'angry': el(x, ey, .037, .037, f.iris || '#e8c21e', '#1a1512', .012); el(x, ey, .014, .017, '#1a1512'); break;
      case 'gold': el(x, ey, .055, .055, '#e9b422', 'rgba(150,90,10,.7)', .008); el(x, ey, .021, .026, '#1a1512'); break;
      case 'hollow': el(x, ey, .05, .06, '#1a1512'); break;
      case 'white': el(x, ey, .036, .038, '#fff', '#1a1512', .008); el(x, ey, .016, .02, '#1a1512'); break;
    }
    const br = f.brow || (f.eye === 'angry' ? 'angry' : null);
    if (br === 'angry') ln([x + s * .06, ey - .085, x - s * .045, ey - .04], .024);
    else if (br === 'thick') ln([x - .04, ey - .065, x + .04, ey - .065], .024);
    else if (br === 'soft') ln([x - .035, ey - .06, x, ey - .078, x + .035, ey - .06], .010);
    else if (br === 'old') ln([x - s * .03, ey - .07, x + s * .03, ey - .075, x + s * .075, ey - .01], .022, '#8d8984');
    if (f.lash) ln([x + s * .022, ey - .012, x + s * .045, ey - .028], .008);
  }
  switch (f.mouth || 'smile') {
    case 'smile': g.strokeStyle = ink; g.lineWidth = X(.014); g.beginPath(); g.arc(X(.5), X(my - .035), X(.048), PI * .2, PI * .8); g.stroke(); break;
    case 'line': ln([.47, my, .53, my], .014); break;
    case 'frown': g.strokeStyle = ink; g.lineWidth = X(.014); g.beginPath(); g.arc(X(.5), X(my + .04), X(.045), PI * 1.2, PI * 1.8); g.stroke(); break;
    case 'open': el(.5, my, .032, .028, '#7a2a22', ink, .01); break;
    case 'red': el(.5, my, .024, .014, '#c8402f'); break;
    case 'fang': ln([.42, my + .012, .5, my - .012, .58, my + .012], .014); for (const s of [-1, 1]) { g.fillStyle = '#fff'; g.strokeStyle = '#1a1512'; g.lineWidth = X(.007); g.beginPath(); g.moveTo(X(.5 + s * .065), X(my)); g.lineTo(X(.5 + s * .05), X(my + .05)); g.lineTo(X(.5 + s * .032), X(my - .004)); g.closePath(); g.fill(); g.stroke(); } break;
    case 'grin': g.fillStyle = '#fff'; g.strokeStyle = '#1a1512'; g.lineWidth = X(.01); g.beginPath(); g.moveTo(X(.42), X(my - .015)); g.quadraticCurveTo(X(.5), X(my + .06), X(.58), X(my - .015)); g.closePath(); g.fill(); g.stroke(); break;
    case 'teeth': g.strokeStyle = '#1a1512'; g.lineWidth = X(.008); for (let k = -3; k <= 3; k++) { g.beginPath(); g.moveTo(X(.5 + k * .022), X(my - .02)); g.lineTo(X(.5 + k * .022), X(my + .02)); g.stroke(); } ln([.42, my, .58, my], .008, '#1a1512'); break;
  }
  if (f.nose === 'dot') { el(.488, my - .075, .006, .008, ink); el(.512, my - .075, .006, .008, ink); }
  if (f.nose === 'tri') { g.fillStyle = '#1a1512'; g.beginPath(); g.moveTo(X(.475), X(my - .085)); g.lineTo(X(.525), X(my - .085)); g.lineTo(X(.5), X(my - .055)); g.fill(); }
  if (f.nose === 'hole') { g.fillStyle = '#1a1512'; g.beginPath(); g.moveTo(X(.5), X(my - .1)); g.lineTo(X(.52), X(my - .055)); g.lineTo(X(.48), X(my - .055)); g.fill(); }
  if (f.dot) el(.5, ey - .105, .015, .017, '#cc2a1c');
  if (f.eye3) { el(.5, ey - .12, .016, .034, '#fff', '#1a1512', .008); el(.5, ey - .12, .008, .014, '#1a1512'); }
  if (f.wang) { for (let k = 0; k < 3; k++) ln([.45, .33 + k * .035, .55, .33 + k * .035], .013, '#1a1512'); ln([.5, .33, .5, .40], .013, '#1a1512'); }
  if (f.whisk) for (const s of [-1, 1]) for (let k = 0; k < 2; k++) ln([.5 + s * .08, my - .03 + k * .025, .5 + s * .2, my - .05 + k * .05], .006);
  if (f.mustache) for (const s of [-1, 1]) ln([.5 + s * .012, my - .035, .5 + s * .06, my - .03, .5 + s * .1, my + .03], .014, f.mustache === 1 ? ink : f.mustache);
  if (f.goatee) { for (let k = -1; k <= 1; k++) ln([.5 + k * .018, my + .04, .5 + k * .012, my + .15], .014, f.goatee === 1 ? ink : f.goatee); }
  if (f.wrinkle) { ln([.44, ey - .15, .5, ey - .16, .56, ey - .15], .006); ln([.45, ey - .125, .5, ey - .135, .55, ey - .125], .006); }
  if (f.eyes8) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) el(.5 + s * (.05 + k * .06), ey - .09 + k * .012, .014, .014, '#d8301c', '#1a1512', .005);
}
const faceTile = f => atlasTile('F' + JSON.stringify(f), (g, S) => drawFace(g, S, f));
function headGeo(r = .62) { const g = sph(r, 22, 14), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, Math.min(1, u.getX(i) * 2)); return g; }

// ---- 头饰、身饰 ----
const R90 = PI / 2;
const ACC = {
  hair(H, c = INK) { H.head.s(.645, c, 0, .075, -.095); },
  bun(H, c = INK) { H.head.s(.2, c, 0, .7, -.05); },
  buns2(H, c = INK) { for (const s of [-1, 1]) { H.head.s(.19, c, s * .4, .56, -.02); H.head.t(.1, .03, RED, s * .32, .44, .02, { r: [R90, 0, s * .6] }); } },
  topknot(H, c = INK) { H.head.s(.17, c, 0, .7, -.04); H.head.c(.12, .15, .12, GOLD, 0, .66, -.04); H.head.c(.02, .02, .6, GOLD, 0, .72, -.04, { r: [0, 0, R90] }); },
  crown5(H) { for (let k = -2; k <= 2; k++) { const a = k * .44; H.head.s(.17, GOLD, Math.sin(a) * .58, .47, Math.cos(a) * .52, { s: [1, 1.5, .28], r: [-.3, a, 0] }); H.head.s(.06, RED, Math.sin(a) * .62, .47, Math.cos(a) * .57); } H.head.t(.585, .045, RED, 0, .25, 0, { r: [R90, 0, 0] }); H.head.s(.5, 0xb03226, 0, .2, -.2, { s: [1.1, 1, .8] }); },
  hoop(H) { H.head.t(.61, .038, GOLD, 0, .2, 0, { r: [R90 + .08, 0, 0] }); for (const s of [-1, 1]) H.head.t(.06, .025, GOLD, s * .07, .2, .615); },
  feathers(H) { for (const s of [-1, 1]) { H.head.tb([[s * .14, .55, 0], [s * .3, 1.15, -.08], [s * .62, 1.7, -.3], [s * 1.05, 2.0, -.62], [s * 1.5, 1.95, -.95]], .035, 0xb65a34); H.head.s(.07, RED, s * .14, .62, 0); for (let k = 1; k < 5; k++) H.head.s(.05, INK, s * (.2 + k * .26), .9 + k * .26 - k * k * .012, -.02 - k * .16, { s: [1, .5, 1] }); } },
  mEars(H, c = 0xe9bb9c) { for (const s of [-1, 1]) { H.head.s(.19, 0xa96a36, s * .62, .04, -.02, { s: [.45, 1, 1] }); H.head.s(.12, c, s * .66, .04, .0, { s: [.4, 1, 1] }); } },
  pigEars(H, c = 0xf0b9ad) { for (const s of [-1, 1]) H.head.s(.36, c, s * .6, .34, .02, { s: [1, 1.15, .22], r: [.2, s * -.3, s * -.75] }); H.head.c(.2, .23, .26, c, 0, -.1, .66, { r: [R90, 0, 0], seg: 12 }); H.head.s(.2, 0xe9a79b, 0, -.1, .78, { s: [1, 1, .3] }); for (const s of [-1, 1]) H.head.s(.04, 0x5a2a24, s * .075, -.09, .84, { s: [1, 1.3, .5] }); },
  sandHair(H) { H.head.s(.645, 0x2c2a2e, 0, .09, -.11); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) H.head.s(.17, 0x2c2a2e, s * (.56 + k * .05), .1 - k * .2, -.12 - k * .03); H.head.t(.6, .04, GOLD, 0, .27, 0, { r: [R90 + .1, 0, 0] }); H.head.t(.09, .028, GOLD, 0, .33, .58, { arc: PI }); },
  beardFull(H, c = 0x2c2a2e) { H.head.s(.42, c, 0, -.44, .13, { s: [1.28, .68, 1.05], t: TL.fur }); },
  beardLong(H, c = 0xf2f0ea, l = .8) { H.head.k(.19, l, c, 0, -.42 - l / 2, .46, { r: [PI + .12, 0, 0], t: TL.fur }); },
  beard3(H, c = INK) { for (const s of [-1, 0, 1]) H.head.k(.06, s ? .5 : .7, c, s * .2, -.6, .44 - Math.abs(s) * .06, { r: [PI + .1, 0, 0] }); },
  bearEars(H, c = 0x2a2626) { for (const s of [-1, 1]) { H.head.s(.2, c, s * .42, .5, 0); H.head.s(.1, 0x8a6b55, s * .42, .5, .13); } },
  ironHelm(H, c = 0x4a4c52) { H.head.add(capG(.67, 1.22), c, 0, TR(0, .02, 0)); H.head.t(.63, .05, 0x2e3036, 0, .25, 0, { r: [R90, 0, 0] }); H.head.k(.07, .3, 0x2e3036, 0, .8, 0); H.head.s(.12, RED, 0, .98, 0, { s: [1, 1.3, 1] }); H.head.b(.14, .22, .06, 0x2e3036, 0, .3, .63); },
  veil(H) { H.head.add(capG(.64, 1.25), INK, 0, TR(0, 0, -.01)); H.head.add(capG(.69, 1.45), WHITE, TL.wash, TR(0, .04, -.09)); H.head.s(.6, WHITE, 0, -.42, -.34, { s: [1.1, 1.35, .62], t: TL.wash }); H.head.s(.12, GOLD, 0, .6, .36, { s: [1, 1.3, .6] }); H.head.s(.05, RED, 0, .6, .44); },
  halo(H, c = 0xf3d98a) { H.head.c(1.0, 1.0, .03, 0xfbf0c4, 0, .12, -.66, { r: [R90, 0, 0], seg: 24 }); H.head.t(1.0, .04, c, 0, .12, -.66); },
  ushnisha(H) { H.head.add(capG(.66, 1.32), 0x2b3556, 0, TR(0, .01, -.02)); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; H.head.s(.1, 0x2b3556, Math.sin(a) * .5, .42, Math.cos(a) * .5 - .02); } H.head.s(.25, 0x2b3556, 0, .68, -.02); H.head.s(.07, 0xd8402c, 0, .82, .08); for (const s of [-1, 1]) H.head.s(.11, H.skin, s * .63, -.2, 0, { s: [.6, 2.1, .8] }); },
  horns(H, c = 0xe8e0c8) { for (const s of [-1, 1]) H.head.k(.11, .46, c, s * .36, .66, .12, { r: [.1, 0, s * -.5] }); },
  horn1(H, c = 0xe8e0c8) { H.head.k(.14, .62, c, 0, .82, .22, { r: [.35, 0, 0] }); },
  bullHorns(H, c = 0xe8e0c8) { for (const s of [-1, 1]) { H.head.tb([[s * .4, .38, 0], [s * .82, .5, 0], [s * 1.0, .82, .04], [s * .92, 1.1, .08]], .085, c); H.head.k(.085, .22, c, s * .88, 1.2, .09, { r: [0, 0, s * .35] }); } },
  antlers(H, c = 0xc9a26a) { for (const s of [-1, 1]) { H.head.tb([[s * .25, .55, 0], [s * .4, .95, 0], [s * .62, 1.3, 0]], .045, c); H.head.tb([[s * .38, .9, 0], [s * .2, 1.2, .05]], .035, c); H.head.tb([[s * .5, 1.1, 0], [s * .8, 1.2, .05]], .035, c); } },
  goatHorns(H, c = 0xb9a887) { for (const s of [-1, 1]) H.head.tb([[s * .25, .55, 0], [s * .34, .9, -.15], [s * .42, .95, -.45], [s * .5, .75, -.6]], .06, c); },
  mian(H, c = 0x2a2624) { H.head.c(.3, .36, .26, c, 0, .68, 0); H.head.b(.9, .05, 1.25, c, 0, .84, 0, { r: [.1, 0, 0] }); for (const z of [-.6, .6]) for (let k = -2; k <= 2; k++) H.head.c(.018, .018, .26, GOLD, k * .16, .7 - (z > 0 ? .06 : -.06), z); H.head.c(.02, .02, 1.0, GOLD, 0, .68, 0, { r: [0, 0, R90] }); },
  wusha(H, c = 0x2a2624) { H.head.c(.48, .56, .3, c, 0, .52, 0); H.head.b(.6, .4, .3, c, 0, .78, -.2); for (const s of [-1, 1]) H.head.b(.5, .12, .03, c, s * .78, .58, -.25); },
  helm(H, c = GOLD) { H.head.add(capG(.67, 1.2), c, TL.armor, TR(0, .02, 0)); H.head.t(.63, .05, 0xb8862a, 0, .26, 0, { r: [R90, 0, 0] }); H.head.c(.03, .05, .3, c, 0, .8, 0); H.head.s(.13, RED, 0, 1.0, 0, { s: [1, 1.4, 1] }); for (const s of [-1, 1]) H.head.s(.2, c, s * .6, .1, -.1, { s: [.3, 1.2, 1] }); },
  phoenix(H, c = GOLD) { ACC.hair(H); for (const s of [-1, 1]) { H.head.t(.17, .06, INK, s * .2, .86, -.06, { r: [0, s * .3, 0] }); H.head.s(.05, c, s * .5, .4, .32); H.head.c(.012, .012, .3, c, s * .56, .22, .25); } H.head.s(.1, c, 0, .62, .34, { s: [1.6, 1, .5] }); H.head.s(.045, RED, 0, .63, .4); },
  ladyHair(H, c) { ACC.hair(H); H.head.s(.22, INK, 0, .72, -.12, { s: [1.2, .8, 1] }); H.head.s(.07, c || 0xe890a0, .3, .56, .3); },
  strawHat(H) { H.head.k(1.0, .38, 0xd9c489, 0, .66, 0, { seg: 14, t: TL.fur }); },
  scarf(H, c = 0x5f7fa8) { H.head.add(capG(.66, 1.3), c, TL.wash, TR(0, .03, -.05)); H.head.s(.1, c, 0, -.15, -.62); },
  oldBun(H, c = 0xe9e6e0) { H.head.s(.645, c, 0, .075, -.1); H.head.s(.16, c, 0, .55, -.45); },
  tallHat(H, c = WHITE) { H.head.c(.26, .36, .95, c, 0, 1.0, 0); H.head.t(.37, .04, c === WHITE ? INK : WHITE, 0, .56, 0, { r: [R90, 0, 0] }); },
  dragonHead(H, c) { ACC.antlers(H, 0xe6c46a); H.head.s(.34, c, 0, -.2, .46, { s: [1.05, .7, 1.1] }); for (const s of [-1, 1]) { H.head.s(.045, INK, s * .1, -.12, .8); H.head.tb([[s * .22, -.2, .7], [s * .6, -.1, .85], [s * .95, -.4, .8]], .022, 0xc8402f); } for (let k = 0; k < 4; k++) H.head.k(.1, .28, 0xe6c46a, 0, .55 - k * .22, -.5 - k * .05, { r: [-1.1, 0, 0] }); },
  oxHead(H, c) { ACC.bullHorns(H); H.head.s(.36, 0xe9d9c4, 0, -.24, .44, { s: [1.05, .75, 1] }); H.head.t(.09, .025, GOLD, 0, -.36, .78); for (const s of [-1, 1]) { H.head.s(.04, INK, s * .1, -.2, .76); H.head.s(.2, c, s * .68, .2, -.05, { s: [1.3, .6, .3] }); } },
  horseHead(H, c, mane = 0xe9e6e0) { H.head.s(.36, c, 0, -.22, .5, { s: [.9, .85, 1.35] }); for (const s of [-1, 1]) { H.head.k(.12, .34, c, s * .3, .68, -.05, { r: [0, 0, s * -.25] }); H.head.s(.035, INK, s * .1, -.18, .95); } for (let k = 0; k < 5; k++) H.head.s(.16, mane, 0, .62 - k * .22, -.42 - k * .05 + (k > 2 ? .1 : 0)); H.head.s(.15, mane, 0, .6, .25, { s: [1, .7, 1] }); },
  lionMane(H, c = 0x5d7f6a) { for (let k = 0; k < 11; k++) { const a = k / 11 * TAU; H.head.s(.3, c, Math.sin(a) * .62, Math.cos(a) * .62 + .02, -.16, { t: TL.fur }); } for (const s of [-1, 1]) H.head.s(.14, c, s * .4, .56, .12); },
  elephant(H, c) { for (const s of [-1, 1]) { H.head.s(.55, c, s * .82, .1, -.12, { s: [1, 1.15, .16], r: [0, s * -.35, 0] }); H.head.k(.07, .5, 0xfbf6e6, s * .24, -.5, .5, { r: [PI - .5, 0, 0] }); } H.head.tb([[0, -.12, .58], [0, -.5, .8], [0, -.9, .78], [0, -1.08, .95], [0, -.98, 1.12]], .13, c); },
  beak(H, c = 0xe6b030) { H.head.k(.2, .55, c, 0, -.12, .78, { r: [R90 + .25, 0, 0] }); },
  crest(H, c = RED) { for (let k = 0; k < 4; k++) H.head.s(.14, c, 0, .68 - k * .04, .3 - k * .2, { s: [.5, 1.2, 1] }); },
  wattle(H) { for (const s of [-1, 1]) H.head.s(.1, RED, s * .08, -.42, .6, { s: [.7, 1.5, .7] }); },
  ratEars(H, c = 0xe8e2da, ns = 1) { for (const s of [-1, 1]) { H.head.s(.27, c, s * .44, .56, -.02, { s: [1, 1, .22] }); H.head.s(.17, 0xf0b9ad, s * .44, .56, .03, { s: [1, 1, .2] }); } if (ns) { H.head.k(.16, .34, c, 0, -.14, .72, { r: [R90, 0, 0] }); H.head.s(.055, 0xe8a090, 0, -.14, .9); } },
  foxEars(H, c = 0xe8e2da) { for (const s of [-1, 1]) { H.head.k(.17, .4, c, s * .36, .68, 0, { r: [0, 0, s * -.3], seg: 4 }); } },
  roundEars(H, c) { for (const s of [-1, 1]) H.head.s(.17, c, s * .44, .52, 0, { s: [1, 1, .5] }); },
  rabbitEars(H, c = WHITE) { for (const s of [-1, 1]) { H.head.s(.14, c, s * .22, 1.0, -.03, { s: [1, 3.3, .55], r: [0, 0, s * -.12] }); H.head.s(.08, 0xf2b5b0, s * .22, 1.0, .03, { s: [1, 3.3, .4], r: [0, 0, s * -.12] }); } },
  skullHair(H) { for (let k = 0; k < 7; k++) { const a = (k / 6 - .5) * 2.4 + PI; H.head.tb([[Math.sin(a) * .5, .4, Math.cos(a) * .5], [Math.sin(a) * .75, -.2, Math.cos(a) * .75], [Math.sin(a) * .7, -.9, Math.cos(a) * .7]], .03, 0x8a8a86); } },
  stalks(H, c) { for (const s of [-1, 1]) { H.head.c(.04, .04, .4, c, s * .25, .72, .15); H.head.s(.09, WHITE, s * .25, .95, .15); H.head.s(.045, INK, s * .25, .96, .22); } },
  antennae(H, c = RED) { for (const s of [-1, 1]) H.head.tb([[s * .15, .5, .3], [s * .3, 1.1, .5], [s * .6, 1.4, .2], [s * .8, 1.3, -.3]], .022, c); H.head.k(.12, .5, c, 0, .78, .1, { r: [-.2, 0, 0] }); },
  flower(H, c = 0xe890a0) { H.head.s(.09, c, .32, .5, .34); H.head.s(.04, GOLD, .32, .5, .42); },
  gem(H, c = RED) { H.head.s(.07, c, 0, .52, .4); },
  monkCap(H, c = 0x8a7a5a) { H.head.add(capG(.66, 1.2), c, TL.wash, TR(0, .03, -.02)); },
  dome(H) { H.head.s(.42, H.skin, 0, .5, .02, { s: [1, 1.25, 1] }); },
  bigEars(H) { for (const s of [-1, 1]) H.head.s(.16, H.skin, s * .63, -.1, 0, { s: [.5, 1.8, .9] }); },
  // ---- 身上 ----
  kasaya(H) { const f = H.fat; H.body.l([[.47 * f, .05], [.56 * f, .08], [.57 * f, .22], [.5 * f, .45], [.39, .68], [.29, .85]], 0xffffff, 0, 0, 0, { t: TL.kasaya, p0: .9, pl: TAU * .8, seg: 16 }); H.body.s(.06, GOLD, .22, .7, .3); H.body.t(.07, .02, GOLD, .22, .7, .32); },
  skirt(H, c = 0xffffff, t = TL.tiger) { const f = H.fat; H.body.l([[.5 * f, -.06], [.585 * f, -.02], [.575 * f, .2], [.5 * f, .44]], c, 0, 0, 0, { t }); },
  skulls(H) { for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + .35; H.body.s(.085, 0xf4f0e2, Math.sin(a) * .36, .78 - Math.cos(a) * .07, Math.cos(a) * .36 + .02); } },
  beads(H, c = 0x6a4a2a) { for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; H.body.s(.05, c, Math.sin(a) * .36, .76 - Math.cos(a) * .12, Math.cos(a) * .36 + .03); } },
  belly(H, c) { H.body.s(.42 * H.fat, c || H.skin, 0, .36, .2, { s: [1, .95, .85] }); H.body.s(.03, 0x9a6a5a, 0, .3, .55 * H.fat); },
  cape(H, c = RED) { const f = H.fat; H.body.l([[.75 * f, -.1], [.66 * f, .3], [.45, .7], [.3, .86]], c, 0, 0, 0, { t: TL.wash, p0: PI * .55, pl: PI * .9 }); },
  wings(H, c = 0xc9a24a) { for (const s of [-1, 1]) { H.body.s(.6, c, s * .78, .66, -.3, { s: [1.3, .55, .12], r: [0, s * .3, s * .5], t: TL.feather }); H.body.s(.4, c, s * 1.3, .5, -.38, { s: [1.3, .5, .1], r: [0, s * .3, s * -.2], t: TL.feather }); } },
  shell(H, c = 0x6f8a5a) { H.body.s(.56, c, 0, .46, -.3, { s: [1, 1.1, .55], t: TL.armor }); },
  ribbon(H, c = 0xe8a8b8) { H.body.t(.72, .035, c, 0, .62, -.12, { arc: PI, s: [1, 1.15, 1] }); for (const s of [-1, 1]) H.body.tb([[s * .72, .62, -.12], [s * .8, .2, -.05], [s * .68, -.1, .1]], .032, c); },
  pads(H, c = GOLD) { H.aL.s(.2, c, 0, .0, 0, { s: [1.1, .7, 1.1], t: TL.armor }); H.aR.s(.2, c, 0, 0, 0, { s: [1.1, .7, 1.1], t: TL.armor }); },
  apron(H, c) { H.body.s(.36, c, 0, .32, .26 * H.fat, { s: [1, 1.2, .7], t: TL.wash }); },
  bib(H, c = RED) { H.body.s(.34, c, 0, .46, .22, { s: [1, 1.1, .7] }); H.body.s(.08, GOLD, 0, .5, .46); },
  claws(H, c = 0xd8553a) { for (const a of [H.aL, H.aR]) { a.s(.2, c, 0, -.56, .05, { s: [1, 1.3, .7] }); a.s(.14, c, .1, -.66, .05, { s: [.5, 1.3, .6] }); } },
  // ---- 尾巴 ----
  mTail(H, c = 0xa96a36) { H.tail.tb([[0, 0, 0], [0, .08, -.3], [0, .4, -.5], [0, .78, -.36], [0, .72, -.1], [0, .5, -.16]], .05, c, { t: TL.fur }); },
  bushTail(H, c, tip = WHITE) { H.tail.s(.22, c, 0, .2, -.38, { s: [1, 1, 2.3], r: [-.5, 0, 0], t: TL.fur }); H.tail.s(.14, tip, 0, .44, -.74); },
  thinTail(H, c) { H.tail.tb([[0, 0, 0], [0, -.1, -.4], [.2, -.15, -.8], [.1, .05, -1.15]], .035, c); },
  pigTail(H, c) { H.tail.t(.09, .03, c, 0, .1, -.12, { r: [0, R90, 0] }); },
  stingTail(H, c = 0x7a3a5a) { for (let k = 0; k < 7; k++) { const a = k / 6 * 2.3; H.tail.s(.17 - k * .012, c, 0, Math.sin(a) * .95 + .1, -.25 - Math.cos(a) * .6 + .6 - k * .0); } H.tail.k(.08, .32, 0x2a2624, 0, .78, .42, { r: [2.4, 0, 0] }); },
  // ---- 脚下 ----
  lotus(H, c = 0xf0a8b4) { for (let j = 0; j < 2; j++) for (let k = 0; k < 9; k++) { const a = k / 9 * TAU + j * .35, r = .62 - j * .12; H.base.s(.3, j ? 0xf6c4cc : c, Math.sin(a) * r, .12 + j * .12, Math.cos(a) * r, { s: [.75, .5 + j * .15, 1], r: [-.5, a, 0], t: TL.wash, w: 8, h: 6 }); } H.base.c(.55, .45, .2, 0xe9cf7a, 0, .25, 0); H.baseY = .34; },
  cloud(H, c = 0xfbfaf6) { for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; H.base.s(.36, c, Math.sin(a) * .5, .12, Math.cos(a) * .42 - .1, { s: [1, .55, 1], w: 8, h: 6 }); } H.base.s(.5, c, 0, .16, 0, { s: [1.2, .5, 1.2], w: 8, h: 6 }); H.base.s(.25, c, -.75, .1, -.5, { s: [1.6, .5, 1], w: 8, h: 6 }); H.baseY = .3; },
};
// ---- 手持道具（Y 向上，握点在原点）----
const pole = (p, l, c, r = .04, y0 = -.75) => p.c(r, r, l, c, 0, y0 + l / 2, 0, { seg: 7 });
const PROPS = {
  jgb(p) { pole(p, 2.5, 0xb8322a, .06); p.c(.075, .075, .3, GOLD, 0, -.62, 0); p.c(.075, .075, .3, GOLD, 0, 1.62, 0); },
  xz(p) { pole(p, 2.5, 0xc79a3a, .035); p.t(.22, .035, GOLD, 0, 1.95, 0); p.t(.1, .025, GOLD, 0, 1.95, 0); p.k(.05, .16, GOLD, 0, 2.25, 0); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) p.t(.07, .016, GOLD, s * (.2 + k * .015), 1.78 - k * .12, 0, { r: [0, R90 * (k % 2), 0] }); },
  rake(p) { pole(p, 2.4, 0x8a6a42, .045); p.b(.95, .13, .13, 0x9aa0a8, 0, 1.68, 0); for (let k = 0; k < 9; k++) p.k(.035, .34, 0xc9ced4, -.42 + k * .105, 1.62, .2, { r: [R90 + .2, 0, 0], seg: 5 }); p.c(.06, .06, .12, GOLD, 0, 1.56, 0); },
  spade(p) { pole(p, 2.6, 0x6a4a36, .045); p.t(.3, .045, 0xc9ced4, 0, 2.15, 0, { arc: PI, r: [0, 0, PI] }); p.c(.05, .07, .12, GOLD, 0, 1.84, 0); p.k(.24, .3, 0xc9ced4, 0, -.82, 0, { s: [1, 1, .3] }); },
  spear(p, c = INK) { pole(p, 2.7, 0x3a3432, .04); p.k(.09, .42, 0xc9ced4, 0, 2.15, 0, { seg: 4 }); p.s(.15, c, 0, 1.8, 0, { s: [1, 1.5, 1], t: TL.fur }); },
  fspear(p) { pole(p, 2.5, 0xb8322a, .04); p.k(.1, .45, GOLD, 0, 1.95, 0, { seg: 4 }); for (const s of [-1, 1]) p.k(.06, .3, 0xe8662a, s * .1, 1.8, 0, { r: [0, 0, s * -.5], seg: 4 }); p.s(.12, RED, 0, 1.62, 0); },
  vase(p) { p.l([[0, 0], [.1, 0], [.16, .12], [.13, .26], [.05, .36], [.05, .48], [.08, .52]], WHITE, 0, .02, 0, { seg: 10 }); p.tb([[0, .5, 0], [.05, .8, 0], [.22, 1.0, 0], [.42, .98, 0]], .018, 0x5a8a4a); for (let k = 0; k < 5; k++) p.s(.06, 0x6fa058, .08 + k * .08, .78 + k * .05 - k * k * .008, 0, { s: [.5, 1.3, .3], r: [0, 0, -.6] }); },
  fan(p, c = 0x6fa058) { pole(p, .6, 0x8a6a42, .03, -.15); p.s(.5, c, 0, .92, 0, { s: [.95, 1.2, .06], t: TL.feather }); p.s(.06, GOLD, 0, .44, 0); },
  sword(p, c = 0xd4dade) { p.b(.09, 1.35, .025, c, 0, .82, 0); p.b(.3, .06, .08, GOLD, 0, .14, 0); p.c(.035, .035, .28, 0x6a3a2a, 0, 0, 0); },
  dao(p) { pole(p, 2.3, 0x6a3a2a, .04); p.b(.26, .8, .03, 0xd4dade, .08, 1.9, 0, { r: [0, 0, -.1] }); p.s(.1, RED, 0, 1.5, 0); },
  trident(p, c = 0xc9ced4) { pole(p, 2.4, 0x5a4a42, .04); p.b(.5, .06, .06, c, 0, 1.65, 0); for (const s of [-1, 0, 1]) p.k(.05, s ? .4 : .6, c, s * .24, 1.65 + (s ? .2 : .3), 0, { seg: 4 }); },
  whisk(p) { pole(p, .7, 0x8a5a3a, .028, -.1); p.k(.13, .8, WHITE, .12, .32, 0, { r: [0, 0, -2.6], t: TL.fur }); },
  gourd(p, c = 0xc8502f) { p.s(.2, c, 0, .2, 0); p.s(.13, c, 0, .47, 0); p.c(.03, .04, .1, 0x6a4a2a, 0, .62, 0); p.t(.1, .02, GOLD, 0, .36, 0, { r: [R90, 0, 0] }); },
  jar(p, c = 0xdfe9ee) { p.l([[0, 0], [.12, 0], [.2, .15], [.16, .32], [.07, .4], [.1, .46]], c, 0, 0, 0, { seg: 10 }); },
  ring(p, c = 0xf4f4f0) { p.t(.3, .05, c, 0, .32, 0); },
  bag(p, c = 0xe9dcc0) { p.s(.3, c, 0, .22, 0, { s: [1, 1.1, 1], t: TL.wash }); p.c(.06, .1, .12, c, 0, .56, 0); p.t(.07, .02, RED, 0, .52, 0, { r: [R90, 0, 0] }); },
  pagoda(p) { for (let k = 0; k < 4; k++) { p.c(.13 - k * .02, .15 - k * .02, .12, 0xd9b44a, 0, .1 + k * .18, 0, { seg: 6 }); p.k(.24 - k * .035, .09, 0xb8862a, 0, .2 + k * .18, 0, { seg: 6 }); } p.k(.04, .2, GOLD, 0, .9, 0); },
  book(p) { p.b(.42, .52, .08, 0x3a4a6a, 0, .25, 0); p.b(.1, .34, .09, WHITE, -.1, .28, 0); },
  brush(p) { pole(p, .6, 0x8a5a3a, .022, -.1); p.k(.04, .14, INK, 0, .56, 0); },
  scroll(p) { p.b(.5, .1, .36, 0xe6c46a, 0, .1, 0); p.b(.5, .1, .36, 0xdcb85a, 0, .21, 0); p.b(.12, .23, .37, 0xb8322a, 0, .15, 0); },
  bowl(p, c = 0x8a5a9a) { p.l([[0, 0], [.1, 0], [.22, .14], [.24, .18]], c, 0, 0, 0, { seg: 10 }); },
  peach(p) { p.s(.17, 0xf4a8a0, 0, .17, 0, { s: [1, 1.1, 1], t: TL.wash }); p.s(.07, 0x6fa058, .06, .36, 0, { s: [1.6, .4, .8] }); },
  basket(p) { p.c(.24, .18, .24, 0xb9955a, 0, .12, 0, { t: TL.armor }); p.t(.22, .02, 0x8a6a42, 0, .24, 0, { arc: PI }); p.s(.12, WHITE, 0, .24, 0, { s: [1.4, .6, 1.2] }); },
  cane(p) { pole(p, 1.6, 0x7a5a3a, .04); p.t(.1, .04, 0x7a5a3a, .1, .85, 0, { arc: PI }); },
  club(p) { pole(p, 2.0, 0x4a4442, .05); p.s(.2, 0x5a5652, 0, 1.4, 0, { s: [1, 1.6, 1] }); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; p.k(.04, .16, 0xc9ced4, Math.sin(a) * .22, 1.3 + (k % 2) * .22, Math.cos(a) * .22, { r: [Math.cos(a) * R90, 0, -Math.sin(a) * R90], seg: 4 }); } },
  hammer(p) { pole(p, 1.5, 0x6a4a36, .04, -.4); p.s(.24, 0xc9963a, 0, 1.2, 0, { s: [1, .9, 1], t: TL.armor }); },
  rod(p) { pole(p, 2.5, 0x3a3a40, .07); p.c(.085, .085, .2, 0x6a6a70, 0, 1.6, 0); },
  pestle(p) { pole(p, 1.4, WHITE, .05, -.3); p.s(.11, WHITE, 0, -.3, 0); p.s(.09, WHITE, 0, 1.1, 0); },
  axe(p) { pole(p, 1.8, 0x7a5a3a, .04, -.5); p.b(.4, .36, .04, 0xc9ced4, .2, 1.1, 0); },
  banner(p, c = RED) { pole(p, 2.8, 0x6a4a36, .03); p.b(.7, .5, .02, c, .37, 1.72, 0, { t: TL.wash }); p.k(.05, .12, GOLD, 0, 2.1, 0); },
  cymbal(p) { p.l([[0, .1], [.1, .1], [.16, .02], [.5, 0]], GOLD, 0, .3, 0, { r: [R90, 0, 0], seg: 16 }); },
  tray(p) { p.c(.26, .22, .05, 0xb8322a, 0, .05, 0); p.s(.09, 0xf6dcc4, 0, .2, 0); p.s(.07, 0xf6dcc4, 0, .33, 0); p.s(.03, 0x6fa058, 0, .41, 0); },
  cup(p) { p.c(.07, .04, .12, GOLD, 0, .08, 0); },
  whip(p) { pole(p, .5, 0x6a4a36, .03, -.1); p.tb([[0, .4, 0], [.3, .8, 0], [.7, .7, 0], [1.0, .2, 0]], .02, 0x3a3432); },
  chain(p) { p.tb([[0, 0, 0], [0, .5, .1], [0, .3, .6], [0, -.2, .9]], .03, 0x4a4a50); },
  lute(p) { p.s(.28, 0xb9854a, 0, .3, 0, { s: [1, 1.3, .35] }); pole(p, .7, 0x6a4a36, .04, .5); },
  sticks(p) { pole(p, .5, 0x8a6a42, .02, -.1); },
  fish(p) { p.s(.2, 0xe8662a, 0, .1, 0, { s: [.6, 1, .4] }); },
  melon(p) { p.s(.22, 0x5a8a4a, 0, .22, 0, { t: TL.tiger }); },
};

// ---- 人形 ----
function buildActor(sp) { return (sp.kind === 'q' ? beast : sp.kind === 'd' ? dragon : sp.kind === 's' ? spider : sp.kind === 'f' ? fishA : human)(sp); }
function addAcc(H, sp) { for (const a of sp.acc || []) { if (typeof a === 'string') ACC[a](H); else ACC[a[0]](H, a[1], a[2]); } }
function human(sp) {
  const fat = sp.fat || 1, skin = sp.skin ?? SKIN, robe = sp.robe ?? 0x8fa8c8, f = sp.face || {};
  const H = { head: new GB(), body: new GB(), aL: new GB(), aR: new GB(), lL: new GB(), lR: new GB(), tail: new GB(), base: new GB(), pr: new GB(), pl: new GB(), sp, fat, skin, robe, baseY: 0 };
  const bt = sp.tile ?? TL.wash;
  H.body.l([[0, 0], [.45 * fat, 0], [.525 * fat, .07], [.53 * fat, .2], [.47 * fat, .42], [.36 * (fat + 1) / 2, .66], [.25, .84], [0, .88]], robe, 0, 0, 0, { t: bt });
  if (sp.collar !== 0) H.body.t(.25, .045, sp.collar || WHITE, 0, .84, 0, { r: [R90, 0, 0] });
  if (sp.belt) H.body.t(.455 * fat, .045, sp.belt, 0, .45, 0, { r: [R90, 0, 0] });
  if (sp.trim) H.body.t(.53 * fat, .035, sp.trim, 0, .1, 0, { r: [R90, 0, 0] });
  H.head.add(headGeo(), f.bg ? 0xffffff : skin, faceTile(f));
  const sl = sp.sleeve ?? robe, hand = sp.hand ?? (f.bg ? (sp.furc || skin) : skin);
  for (const a of [H.aL, H.aR]) { a.c(.10, .165, .42, sl, 0, -.2, 0, { t: bt === TL.kasaya ? TL.wash : bt }); a.s(.125, hand, 0, -.47, 0, { w: 10, h: 7 }); }
  const pants = sp.pants ?? 0xe9e2d2, shoe = sp.shoe ?? 0x3a3432;
  for (const l of [H.lL, H.lR]) { l.c(.115, .125, .26, pants, 0, -.15, 0, { seg: 8 }); l.s(.165, shoe, 0, -.27, .05, { s: [1, .72, 1.4], w: 10, h: 7 }); }
  addAcc(H, sp);
  if (sp.prop) PROPS[sp.prop](H.pr, sp.propc); if (sp.prop2) PROPS[sp.prop2](H.pl, sp.prop2c);
  const A = { sp, kind: 'h', root: new Group(), inner: new Group(), upper: new Group(), headG: new Group(), aL: new Group(), aR: new Group(), lL: new Group(), lR: new Group(), tail: new Group(), baseY: H.baseY, fat };
  A.root.add(A.inner); A.inner.add(A.upper, A.lL, A.lR); A.upper.position.y = .3; A.upper.add(H.body.mesh(), A.headG, A.aL, A.aR, A.tail);
  A.headG.position.set(0, .86, 0); const hm = H.head.mesh(); hm.position.y = .5; A.headG.add(hm);
  const sx = .3 * (fat + 1) / 2 + .08; A.aL.position.set(sx, .72, 0); A.aR.position.set(-sx, .72, 0); A.aL.add(H.aL.mesh()); A.aR.add(H.aR.mesh());
  A.lL.position.set(.2 * fat, .34, 0); A.lR.position.set(-.2 * fat, .34, 0); A.lL.add(H.lL.mesh()); A.lR.add(H.lR.mesh());
  A.tail.position.set(0, .12, -.42 * fat); if (!H.tail.empty) A.tail.add(H.tail.mesh());
  if (!H.base.empty) { const b = H.base.mesh(); A.root.add(b); A.base = b; }
  for (const [gb, arm, k] of [[H.pr, A.aR, 'propR'], [H.pl, A.aL, 'propL']]) if (!gb.empty) { const m = new Group(); m.position.set(0, -.47, 0); m.rotation.x = R90 - .42; m.add(gb.mesh()); arm.add(m); A[k] = m; }
  A.root.userData.actor = A; return A;
}
// ---- 四足 ----
function beast(sp) {
  const c = sp.robe ?? WHITE, f = sp.face || {}, flat = sp.flat;
  const H = { head: new GB(), body: new GB(), tail: new GB(), aL: new GB(), aR: new GB(), base: new GB(), sp, fat: 1, skin: c, baseY: 0 };
  const bt = sp.tile ?? TL.fur;
  H.body.s(.5, c, 0, 0, 0, { s: flat ? [1.6, .62, 1.8] : [1, .92, 1.5], t: bt, w: 14, h: 10 });
  if (sp.saddle) { H.body.s(.4, sp.saddle, 0, .22, 0, { s: [1.15, .6, 1], t: TL.kasaya }); }
  if (sp.shellc) H.body.s(.55, sp.shellc, 0, .2, 0, { s: [1.5, .6, 1.7], t: TL.armor });
  H.head.add(headGeo(), f.bg ? 0xffffff : c, faceTile(f));
  addAcc(H, sp);
  const A = { sp, kind: 'q', root: new Group(), inner: new Group(), headG: new Group(), tail: new Group(), legs: [], baseY: 0 };
  A.root.add(A.inner); const bm = H.body.mesh(); const by = flat ? .5 : .82; bm.position.y = by; A.inner.add(bm, A.headG, A.tail); A.bodyM = bm;
  const hs = sp.hs || .8; A.headG.position.set(0, by + (flat ? .1 : .35), flat ? .95 : .78); A.headG.scale.setScalar(hs); const hm = H.head.mesh(); hm.position.y = .3; A.headG.add(hm);
  const lc = sp.legc ?? c, hoof = sp.hoof ?? 0x3a3432, lh = flat ? .3 : .5;
  for (const [x, z] of [[.3, .45], [-.3, .45], [.3, -.45], [-.3, -.45]]) { const g = new GB(); g.c(.13, .15, lh, lc, 0, -lh / 2, 0, { seg: 8, t: bt }); g.s(.17, hoof, 0, -lh, .03, { s: [1, .6, 1.2], w: 8, h: 6 }); const G = new Group(); G.position.set(x * (flat ? 1.6 : 1), lh + .08, z * (flat ? 1.5 : 1)); G.add(g.mesh()); A.inner.add(G); A.legs.push(G); }
  A.tail.position.set(0, by + .1, flat ? -.9 : -.72); if (!H.tail.empty) A.tail.add(H.tail.mesh());
  A.root.userData.actor = A; return A;
}
// ---- 龙 ----
function dragon(sp) {
  const c = sp.robe ?? WHITE, f = sp.face || {};
  const A = { sp, kind: 'd', root: new Group(), inner: new Group(), headG: new Group(), segs: [], baseY: 0 };
  A.root.add(A.inner);
  const N = 13; for (let i = 0; i < N; i++) { const r = lerp(.36, .08, i / N), g = new GB(); g.s(r, c, 0, 0, 0, { t: TL.scale, s: [1, 1, 1.5], w: 10, h: 7 }); g.k(r * .5, r * 1.1, sp.fin ?? 0xe6c46a, 0, r * .95, 0, { seg: 4 }); if (i === 2 || i === 7) for (const s of [-1, 1]) { g.c(.06, .08, .4, c, s * r * 1.1, -r * .8, 0, { r: [0, 0, s * .6] }); g.s(.1, sp.fin ?? 0xe6c46a, s * (r + .28), -r - .2, .05); } const m = g.mesh(); A.inner.add(m); A.segs.push(m); }
  const H = { head: new GB(), sp, fat: 1, skin: c }; H.head.add(headGeo(), f.bg ? 0xffffff : c, faceTile(f)); addAcc(H, sp);
  A.headG.add(H.head.mesh()); A.headG.scale.setScalar(.85); A.inner.add(A.headG);
  A.root.userData.actor = A; return A;
}
// ---- 蜘蛛 / 蝎子 ----
function spider(sp) {
  const c = sp.robe ?? 0x3a3038, f = sp.face || { bg: '#4a3a48', eye: 'angry', iris: '#d8301c', mouth: 'fang', eyes8: 1, dark: 1 };
  const A = { sp, kind: 's', root: new Group(), inner: new Group(), headG: new Group(), legs: [], baseY: 0 };
  const b = new GB(); b.s(.78, c, 0, .85, -.7, { s: [1, .85, 1.15], t: TL.fur, w: 14, h: 10 });
  if (sp.scorp) { for (let k = 0; k < 7; k++) { const a = k / 6 * 2.5; b.s(.24 - k * .02, c, 0, .9 + Math.sin(a) * 1.3, -1.3 - Math.cos(a) * .7 + .7); } b.k(.1, .4, INK, 0, 1.75, -.1, { r: [2.2, 0, 0] }); for (const s of [-1, 1]) { b.tb([[s * .4, .7, .3], [s * 1.0, .8, .8], [s * .9, .8, 1.4]], .1, c); b.s(.26, c, s * .9, .8, 1.6, { s: [.8, .6, 1.4] }); } }
  else { for (let k = 0; k < 3; k++) b.s(.14, sp.mark ?? RED, 0, 1.42 - k * .1, -.5 - k * .3, { s: [1.2, .4, 1] }); }
  A.root.add(A.inner); A.inner.add(b.mesh(), A.headG);
  const H = { head: new GB(), sp, fat: 1, skin: c }; H.head.add(headGeo(), 0xffffff, faceTile(f)); addAcc(H, sp);
  A.headG.add(H.head.mesh()); A.headG.position.set(0, .95, .3); A.headG.scale.setScalar(.85);
  for (let k = 0; k < 8; k++) { const s = k < 4 ? 1 : -1, i = k % 4, g = new GB(); g.tb([[0, 0, 0], [s * .75, .55, 0], [s * 1.35, -.82, 0]], .065, sp.legc ?? 0x2a2428); const G = new Group(); G.position.set(s * .45, .85, -.15 - i * .3 + .35); G.rotation.y = s * (-.55 + i * .37); G.add(g.mesh()); A.inner.add(G); A.legs.push(G); G.userData.ry = G.rotation.y; }
  A.root.userData.actor = A; return A;
}
// ---- 鱼 ----
function fishA(sp) {
  const c = sp.robe ?? 0xe8662a, g = new GB();
  g.s(.3, c, 0, 0, 0, { s: [.55, .8, 1.3], t: TL.scale }); g.k(.22, .34, sp.fin ?? c, 0, 0, -.5, { r: [R90, 0, 0], s: [.2, 1, 1], seg: 4 }); g.k(.1, .2, sp.fin ?? c, 0, .26, 0, { s: [.3, 1, 1.4], seg: 4 });
  for (const s of [-1, 1]) { g.s(.05, WHITE, s * .13, .06, .26); g.s(.028, INK, s * .155, .06, .28); }
  const A = { sp, kind: 'f', root: new Group(), inner: new Group(), baseY: 0 }; A.root.add(A.inner); A.inner.add(g.mesh()); A.root.userData.actor = A; return A;
}

// ============ 动作 ============
function poseActor(a, pose, t) {
  const ph = a.ph || 0, S = Math.sin, k = a.kind;
  if (k === 'h') {
    let by = 0, lean = 0, hx = 0, hy = 0, hz = 0, aLx = 0, aLz = .14, aRx = 0, aRz = -.14, lLx = 0, lRx = 0, rx = 0, tw = 0, iy = 0;
    const hold = a.propR && a.propR.visible ? -1.15 : 0, holdL = a.propL && a.propL.visible ? -1.15 : 0; aRx = hold; aLx = holdL;
    switch (pose) {
      case 'walk': { const w = t * 9 + ph; lLx = S(w) * .75; lRx = -S(w) * .75; aLx = holdL ? holdL + S(w) * .1 : -S(w) * .6; aRx = hold ? hold + S(w) * .12 : S(w) * .6; by = Math.abs(S(w)) * .07; hz = S(w) * .04; lean = .06; break; }
      case 'run': { const w = t * 14 + ph; lLx = S(w) * 1.0; lRx = -S(w) * 1.0; aLx = -S(w) * .9 + holdL * .5; aRx = hold ? hold : S(w) * .9; by = Math.abs(S(w)) * .12; lean = .25; break; }
      case 'talk': hx = S(t * 5 + ph) * .07; aLx = -.95 + S(t * 4 + ph) * .3; aLz = .35; by = S(t * 2 + ph) * .02; break;
      case 'fight': { const w = t * 7 + ph; aRx = -1.7 + S(w) * 1.15; aRz = -.3; aLx = -.6 + Math.cos(w) * .35; aLz = .55; by = Math.abs(S(w * .5)) * .28; lean = .12; lLx = S(w * .5) * .55; lRx = -S(w * .5) * .55; hz = S(w) * .06; tw = S(w) * .12; break; }
      case 'spin': aRx = -1.6 + S(t * 16) * 1.4; aRz = -.5 + Math.cos(t * 16) * .5; aLx = -2.4; aLz = .4; by = .15 + S(t * 6) * .1; tw = S(t * 8) * .2; break;
      case 'bow': lean = .7 + S(t * 3 + ph) * .1; aLx = aRx = -1.25; aLz = -.35; aRz = .35; break;
      case 'kneel': iy = -.2; lLx = lRx = 1.3; lean = .55 + S(t * 2.5 + ph) * .12; aLx = aRx = -1.3; aLz = -.35; aRz = .35; break;
      case 'pray': aLx = aRx = -1.25; aLz = -.5; aRz = .5; hx = .12 + S(t * 2 + ph) * .04; by = S(t * 2 + ph) * .015; break;
      case 'sit': iy = -.24; lLx = lRx = -1.5; aLx = aRx = -.7; aLz = -.25; aRz = .25; by = S(t * 1.6 + ph) * .012; break;
      case 'lie': rx = -R90 + .08; iy = .42; hz = S(t * 2 + ph) * .04; break;
      case 'sleep': rx = -R90 + .08; iy = .42; by = S(t * 1.5) * .02; break;
      case 'cheer': aLx = aRx = -2.8 + S(t * 9 + ph) * .25; aLz = .35; aRz = -.35; by = Math.abs(S(t * 8 + ph)) * .32; lLx = S(t * 8 + ph) * .3; lRx = -lLx; break;
      case 'fly': lean = .32; by = S(t * 2 + ph) * .14; lLx = .35; lRx = .6; aLx = holdL || -.5; aLz = .5; break;
      case 'cower': hz = S(t * 30) * .05; lean = .45; aLx = aRx = -2.6; aLz = -.5; aRz = .5; iy = -.08; lLx = lRx = .3; break;
      case 'fan': aRx = -1.7 + S(t * 6) * .9; aRz = -.2 + Math.cos(t * 6) * .5; lean = .12; tw = S(t * 6) * .2; break;
      case 'eat': aLx = -2.15 + S(t * 7 + ph) * .28; aLz = -.55; hx = .12 + S(t * 7) * .05; break;
      case 'cast': aLx = -2.9 + S(t * 5) * .15; aLz = .2; by = S(t * 3) * .04; hx = -.15; break;
      case 'dance': by = Math.abs(S(t * 4 + ph)) * .16; aLx = -1.5 + S(t * 4 + ph) * .9; aRx = -1.5 - S(t * 4 + ph) * .9; aLz = .8; aRz = -.8; tw = S(t * 2 + ph) * .6; hz = S(t * 4 + ph) * .12; break;
      case 'tied': aLx = aRx = .5; aLz = -.3; aRz = .3; hz = S(t * 6 + ph) * .1; hx = S(t * 4) * .06; break;
      case 'hurt': lean = .5 + S(t * 9) * .06; hz = S(t * 13) * .08; aLx = aRx = -.9; aLz = -.7; aRz = .7; iy = -.06; break;
      case 'point': aLx = -1.55 + S(t * 3) * .06; hx = -.05; by = S(t * 2 + ph) * .02; break;
      case 'give': aLx = aRx = -1.35; aLz = -.2; aRz = .2; lean = .12; break;
      case 'push': { const w = t * 8 + ph; aLx = aRx = -1.45; lean = .4; lLx = S(w) * .6; lRx = -lLx; by = Math.abs(S(w)) * .04; break; }
      case 'chop': aRx = -1.6 + S(t * 3.2 + ph) * 1.3; aLx = -1.2 + S(t * 3.2 + ph) * .9; aLz = -.4; lean = .2 + S(t * 3.2 + ph) * .18; break;
      case 'laugh': by = Math.abs(S(t * 10 + ph)) * .08; hx = -.2; aLx = -.5; aLz = .7; aRz = -.7; aRx = hold || -.5; break;
      case 'swim': rx = R90 - .2; iy = .1; aLx = -2.6 + S(t * 6) * .8; aRx = -2.6 - S(t * 6) * .8; lLx = S(t * 8) * .5; lRx = -lLx; break;
      case 'ride': iy = .0; lLx = -1.2; lRx = -1.2; aLx = -.8; by = Math.abs(S(t * 9)) * .05; break;
      case 'freeze': aLx = -2.7; aLz = .2; aRx = -1.0; hx = -.2; break;
      case 'tumble': rx = t * 9; iy = .9; aLx = aRx = -2.6; lLx = lRx = -1; break;
      default: by = S(t * 2 + ph) * .022; hz = S(t * 1.3 + ph) * .05; hy = S(t * .7 + ph) * .15; aLx += S(t * 2 + ph) * .06; if (!hold) aRx = -S(t * 2 + ph) * .06;
    }
    a.inner.position.y = by + iy + a.baseY; a.inner.rotation.x = rx; a.upper.rotation.set(lean, tw, 0);
    a.headG.rotation.set(hx - lean * .5, hy, hz); a.aL.rotation.set(aLx, 0, aLz); a.aR.rotation.set(aRx, 0, aRz); a.lL.rotation.x = lLx; a.lR.rotation.x = lRx; a.tail.rotation.y = S(t * 3 + ph) * .3;
    if (a.base) a.base.position.y = S(t * 2 + ph) * .03;
  } else if (k === 'q') {
    let by = 0, rx = 0, hx = S(t * 1.5 + ph) * .06, w = 0, amp = 0, iy = 0, rz = 0;
    if (pose === 'walk') { w = t * 9 + ph; amp = .6; by = Math.abs(S(w)) * .05; }
    else if (pose === 'run') { w = t * 15 + ph; amp = .9; by = Math.abs(S(w)) * .12; }
    else if (pose === 'fight') { rx = -.5 + S(t * 6) * .12; w = t * 10; amp = .5; iy = .3; hx = S(t * 8) * .15; }
    else if (pose === 'lie' || pose === 'sleep') { iy = a.sp.flat ? -.15 : -.36; amp = 0; rz = pose === 'lie' ? 0 : .1; }
    else if (pose === 'eat') { hx = .5 + S(t * 6) * .12; }
    else if (pose === 'hurt') { rz = S(t * 20) * .06; }
    a.inner.position.y = by + iy; a.inner.rotation.set(rx, 0, rz); a.headG.rotation.set(hx, S(t * .8 + ph) * .2, 0);
    const lie = pose === 'lie' || pose === 'sleep';
    a.legs.forEach((L, i) => { L.rotation.x = lie ? (i < 2 ? -1.3 : 1.3) : S(w + (i === 0 || i === 3 ? 0 : PI)) * amp; });
    a.tail.rotation.y = S(t * 4 + ph) * .4;
  } else if (k === 'd') {
    const sp = pose === 'fight' ? 5 : 2.6; const n = a.segs.length;
    for (let i = 0; i < n; i++) { const s = (i + 1) * .44; a.segs[i].position.set(S(t * sp - i * .55 + ph) * .55, 1.3 + S(t * sp * .7 - i * .5) * .4, -s); a.segs[i].rotation.y = Math.cos(t * sp - i * .55 + ph) * .5; }
    a.headG.position.set(S(t * sp + ph) * .5, 1.45 + S(t * sp * .7 + .4) * .4, .15); a.headG.rotation.set(pose === 'bow' ? .5 : 0, S(t * sp + ph) * .25, 0);
  } else if (k === 's') {
    a.inner.position.y = Math.abs(S(t * 5 + ph)) * .08 + (pose === 'fight' ? .25 : 0); a.inner.rotation.x = pose === 'fight' ? -.25 : pose === 'lie' ? PI : 0; if (pose === 'lie') a.inner.position.y = 1.7;
    const sp = pose === 'idle' ? 3 : 11; a.legs.forEach((L, i) => { L.rotation.y = L.userData.ry + S(t * sp + i * 1.9 + ph) * .28; L.rotation.z = S(t * sp + i * 2.3) * .14; });
    a.headG.rotation.z = S(t * 3 + ph) * .1;
  } else if (k === 'f') { a.inner.rotation.y = S(t * 7 + ph) * .3; a.inner.position.y = S(t * 2 + ph) * .1; }
}

export { THREE, MAT, GB, TL, ACC, PROPS, human, beast, poseActor, buildActor, atlasTex, faceTile, gradTex, mask, PAINT, cv, mkTex, hash2, fbm, RNG, SKIN, INK, GOLD, RED, WHITE };
