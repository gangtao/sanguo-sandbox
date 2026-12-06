// 世界：真实比例（米）的战区地形、水系、天光、后期调色、镜头
import * as THREE from 'three';
export const LONc = 114.1, LATc = 35.175;
export const KX = 111320 * Math.cos(35.1 * Math.PI / 180), KZ = 110950;
export const EX = 3; // 高程竖向夸张，山地更醒目
export const proj = (lon, lat) => [(lon - LONc) * KX, -(lat - LATc) * KZ];
export const unproj = (x, z) => [x / KX + LONc, -z / KZ + LATc];

let HM = null, META = null;
export async function loadWorld(base = 'map/') {
  META = await (await fetch(base + 'meta.json')).json();
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = base + 'height.png'; });
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, img.width, img.height).data;
  HM = new Float32Array(img.width * img.height);
  for (let i = 0; i < HM.length; i++) HM[i] = d[i * 4] * 256 + d[i * 4 + 1] - META.offset;
  META.W = img.width; META.H = img.height;
  const RV = await (await fetch(base + 'rivers.json')).json();
  return { META, RV };
}
// 局部地形起伏（如延津南阪），叠加在高程上
export const BUMPS = [];
// 地面高度（米，已夸张），双线性
export function hAt(x, z) {
  let b = 0; for (const f of BUMPS) b += f(x, z);
  return hBase(x, z) + b;
}
// 地形网格建好后，高度按网格三角面插值，和画出来的地面完全一致（士兵不会陷进地里）
let GRID = null;
function hMesh(x, z) {
  const G = GRID, u = Math.max(0, Math.min(G.NX - 1e-6, (x - G.x0) / G.dx)), v = Math.max(0, Math.min(G.NZ - 1e-6, (z - G.z0) / G.dz));
  const i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, R = G.NX + 1, H = G.H;
  const a = H[j * R + i], b = H[(j + 1) * R + i], c = H[(j + 1) * R + i + 1], d = H[j * R + i + 1];
  return fu + fv <= 1 ? a + (d - a) * fu + (b - a) * fv : c + (b - c) * (1 - fu) + (d - c) * (1 - fv);
}
function hBase(x, z) {
  if (GRID) return hMesh(x, z);
  const [lon, lat] = unproj(x, z);
  const u = (lon - META.lon[0]) / (META.lon[1] - META.lon[0]) * (META.W - 1), v = (META.lat[1] - lat) / (META.lat[1] - META.lat[0]) * (META.H - 1);
  const i = Math.max(0, Math.min(META.W - 2, Math.floor(u))), j = Math.max(0, Math.min(META.H - 2, Math.floor(v)));
  const fu = Math.max(0, Math.min(1, u - i)), fv = Math.max(0, Math.min(1, v - j)), W = META.W;
  const a = HM[j * W + i], b = HM[j * W + i + 1], c = HM[(j + 1) * W + i], d = HM[(j + 1) * W + i + 1];
  return ((a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv) * EX;
}
export const bounds = () => { const [x0, z0] = proj(META.lon[0], META.lat[1]), [x1, z1] = proj(META.lon[1], META.lat[0]); return { x0, z0, x1, z1 }; };

// 渲染器和场景
export function makeRenderer(canvas, shot) {
  const ren = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: false, preserveDrawingBuffer: !!shot });
  ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.setSize(innerWidth, innerHeight, false);
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
  return ren;
}

export const TIME = { value: 0 };
// 地形细节：在近处叠加程序噪声（田垄、土色斑驳），远处只用烘焙的大图
function detailPatch(mat, strength = 1) {
  mat.onBeforeCompile = s => {
    s.uniforms.uDet = { value: strength };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP;uniform float uDet;
float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p*=2.1;a*=.5;}return s;}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{float cd=length(vWP-cameraPosition);float k=uDet*(1.-smoothstep(3000.,14000.,cd));
 float n=fb(vWP.xz*.02),n2=fb(vWP.xz*.15);
 // 田畦：几十米的条块，方向随区块变化
 vec2 cell=floor(vWP.xz/180.);float ang=hh(cell)*3.14;vec2 dd=vec2(cos(ang),sin(ang));float row=sin(dot(vWP.xz,dd)*.9)*.5+.5;
 float fld=step(.35,hh(cell+7.))*(1.-smoothstep(.0,.4,abs(fract(vWP.x/180.)-.5)*0.)) ;
 vec3 dc=diffuseColor.rgb*(0.86+.28*n)*(0.94+.12*n2);
 dc=mix(dc,dc*vec3(.92,1.02,.86)*(0.9+.12*row),fld*.6);
 float edge=smoothstep(.48,.5,max(abs(fract(vWP.x/180.)-.5),abs(fract(vWP.z/180.)-.5)));dc=mix(dc,dc*1.12,edge*.5);
 diffuseColor.rgb=mix(diffuseColor.rgb,dc,k);}`);
  };
  mat.customProgramCacheKey = () => 'det' + strength;
  return mat;
}

export async function buildTerrain(scene) {
  const B = bounds(), W = B.x1 - B.x0, H = B.z1 - B.z0;
  const NX = 511, NZ = Math.round(511 * H / W);
  const g = new THREE.PlaneGeometry(W, H, NX, NZ); g.rotateX(-Math.PI / 2); g.translate((B.x0 + B.x1) / 2, 0, (B.z0 + B.z1) / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, hAt(p.getX(i), p.getZ(i)));
  { const Hs = new Float32Array(p.count); for (let i = 0; i < p.count; i++) Hs[i] = p.getY(i); GRID = { x0: B.x0, z0: B.z0, dx: W / NX, dz: H / NZ, NX, NZ, H: Hs }; }
  g.computeVertexNormals();
  // 水墨舆图：平原留纸色，山按高度和坡度染淡墨、石青；不用卫星底图
  const col = [], c = new THREE.Color(), nrm = g.attributes.normal;
  const PAPER = new THREE.Color('#f1e9d6'), PLAIN = new THREE.Color('#e6dcc2'), HILL = new THREE.Color('#d2cebb'), PEAK = new THREE.Color('#a3aaa4');
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), sl = 1 - nrm.getY(i), x = p.getX(i), z = p.getZ(i);
    const n = Math.sin(x * .00021 + z * .00013) * Math.sin(x * .00007 - z * .00019);
    const h = Math.min(1, Math.max(0, (y - 120 * EX) / (900 * EX)));
    c.copy(PAPER).lerp(PLAIN, .45 + .35 * n);
    c.lerp(HILL, Math.min(1, h * 1.6 + sl * 2.2)); c.lerp(PEAK, Math.min(1, Math.max(0, h * 1.3 - .35) + sl * 1.2));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = inkMat(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: GRAD }), .75);
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m);
  // 装裱：舆图四周一圈绫边，下面是素纸
  const fr = inkMat(new THREE.MeshToonMaterial({ color: '#cbbf9f', gradientMap: GRAD }), 1);
  const T = 2500, Y0 = -400, Y1 = 400;
  for (const [w, d, cx, cz] of [[W + 2 * T, T, (B.x0 + B.x1) / 2, B.z0 - T / 2], [W + 2 * T, T, (B.x0 + B.x1) / 2, B.z1 + T / 2], [T, H, B.x0 - T / 2, (B.z0 + B.z1) / 2], [T, H, B.x1 + T / 2, (B.z0 + B.z1) / 2]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, Y1 - Y0, d), fr); b.position.set(cx, (Y0 + Y1) / 2, cz); b.receiveShadow = true; scene.add(b);
  }
  return m;
}

// 水：河道带和湖面。贴地，带一点镜面反光
// 水墨材质：alpha 通道写类别（1 景物 .75 地形 .5 人物 .25 水火），后期按类别画线
export const GRAD = (() => { const t = new THREE.DataTexture(new Uint8Array([110, 170, 220, 255]), 4, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
export function inkMat(mat, m) { mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a=' + m.toFixed(2) + ';'); }; mat.customProgramCacheKey = () => 'ink' + m; return mat; }
export const waterMat = inkMat(new THREE.MeshBasicMaterial({ color: '#8fa3a8' }), .25);
export function buildWater(scene, RV) {
  for (const r of RV.rivers) {
    const pts = r.pts.map(([lo, la]) => proj(lo, la)), w = r.w * KX * .5, pos = [], idx = [];
    let n = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let nx = -(b[1] - a[1]), nz = b[0] - a[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      const y = hAt(pts[i][0], pts[i][1]) + 12;
      const ww = w * (.85 + .3 * Math.sin(i * .14));
      pos.push(pts[i][0] + nx * ww, y, pts[i][1] + nz * ww, pts[i][0] - nx * ww, y, pts[i][1] - nz * ww);
      if (i) { const o = (n - 1) * 2; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); } n++;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, waterMat); m.receiveShadow = true; scene.add(m);
  }
  for (const lk of RV.lakes) {
    const P = lk.pts.map(([lo, la]) => proj(lo, la));
    const cx = P.reduce((s, p) => s + p[0], 0) / P.length, cz = P.reduce((s, p) => s + p[1], 0) / P.length;
    const sh = new THREE.Shape(); const c = new THREE.SplineCurve(P.concat([P[0]]).map(p => new THREE.Vector2(p[0] - cx, p[1] - cz)));
    sh.setFromPoints(c.getSpacedPoints(80));
    const g = new THREE.ShapeGeometry(sh); g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, waterMat); m.position.set(cx, hAt(cx, cz) + 12, cz); scene.add(m);
  }
}

// 天光：三种（阴天、斜阳、夜）。参数沿用画风 A
export const LIGHTS = {
  overcast: { hi: 1.5, si: 1.6, hc: '#ffffff', gc: '#b8b0a0', sc: '#fffaf0', d: [-.4, 1, .3], sky0: '#f1e9d6', sky1: '#f1e9d6', fog: '#f1e9d6', exp: 1.0, grade: 0 },
  harsh: { hi: 1.4, si: 1.9, hc: '#fffaf2', gc: '#b8b0a0', sc: '#fff4e6', d: [-.85, .55, -.25], sky0: '#f1e6d0', sky1: '#f1e6d0', fog: '#f1e6d0', exp: 1.0, grade: 1 },
  dark: { hi: 1.0, si: 1.0, hc: '#dfe4ee', gc: '#8a8a90', sc: '#e6ecf6', d: [-.5, .8, -.4], sky0: '#d8d8d2', sky1: '#d8d8d2', fog: '#d8d8d2', exp: 1.0, grade: 2 },
};
export function makeLights(scene) {
  const hemi = new THREE.HemisphereLight('#d8dce0', '#4a4236', 2), sun = new THREE.DirectionalLight('#ece8e0', 2);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = 1;
  scene.add(hemi, sun, sun.target);
  return { hemi, sun };
}

// 后期：水墨。深度和颜色勾墨线，淡彩降饱和，纸纹贴在地面上，远处淡入纸色
function paperTex() { const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S), d = im.data;
  const hh = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), X = ((xi % 64) + 64) % 64, Y = ((yi % 64) + 64) % 64, X1 = (X + 1) % 64, Y1 = (Y + 1) % 64; return (hh(X, Y) * (1 - u) + hh(X1, Y) * u) * (1 - v) + (hh(X, Y1) * (1 - u) + hh(X1, Y1) * u) * v; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, f = (x, y, k) => vn(x * k / 8, y * k / 8);
    const fine = .5 + (hh(x, y) - .5) * .5 + (f(x * 1.5, y * .4, .5) - .5) * .5, mid = f(x, y, .5) * .5 + f(x, y, 1) * .3 + f(x, y, 2) * .2, streak = f(x * .2, y * 3, 1);
    d[i] = fine * 255; d[i + 1] = mid * 255; d[i + 2] = streak * 255; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
export function makePost(ren) {
  const RT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
  const mat = new THREE.ShaderMaterial({
    uniforms: { tC: { value: RT.texture }, tD: { value: RT.depthTexture }, tP: { value: paperTex() }, ivp: { value: new THREE.Matrix4() }, camP: { value: new THREE.Vector3() }, res: { value: new THREE.Vector2() }, near: { value: 1 }, far: { value: 1e6 }, cdist: { value: 1e5 }, grade: { value: 0 }, expo: { value: 1 }, t: { value: 0 }, pxs: { value: 1 } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `precision highp float;varying vec2 vUv;uniform sampler2D tC,tD,tP;uniform mat4 ivp;uniform vec3 camP;uniform vec2 res;uniform float near,far,cdist,grade,t,pxs;
float LZ(float d){return near*far/(far-d*(far-near));}
vec3 wpos(vec2 uv,float d){vec4 p=ivp*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
float isCh(float a){return step(.37,a)*step(a,.62);}
void main(){
 vec2 px=1./res;vec4 c0=texture2D(tC,vUv);float d0=texture2D(tD,vUv).x;bool sky=d0>.999999;float z0=LZ(d0);
 vec3 P=wpos(vUv,d0);float m0=c0.a;float ch=isCh(m0);
 vec3 pS=texture2D(tP,gl_FragCoord.xy/512.).rgb;vec3 nz=sky?pS:texture2D(tP,P.xz*(6./cdist)).rgb;vec3 nl=sky?texture2D(tP,gl_FragCoord.xy/1900.).rgb:texture2D(tP,P.xz*(.9/cdist)).rgb;
 float nearC=ch;for(int i=0;i<4;i++){vec2 o=(i==0?vec2(1.5,0.):i==1?vec2(-1.5,0.):i==2?vec2(0.,1.5):vec2(0.,-1.5))*px*pxs;nearC=max(nearC,isCh(texture2D(tC,vUv+o).a));}
 float rad=(nearC>.5?1.1:mix(.8,2.4,smoothstep(.3,.72,nl.g)))*pxs;
 float e=0.,cm=0.,am=0.;vec3 g0=sqrt(max(c0.rgb,0.));float zmin=z0;
 for(int i=0;i<8;i++){float a=float(i)*.7853982+.3;vec2 o=vec2(cos(a),sin(a))*px*rad;vec4 c=texture2D(tC,vUv+o);float z=LZ(texture2D(tD,vUv+o).x);
  e=max(e,smoothstep(.012,.05,(z-z0)/z0));zmin=min(zmin,z);cm=max(cm,length(sqrt(max(c.rgb,0.))-g0));am=max(am,abs(c.a-m0));}
 float waterE=step(.1,m0)*step(m0,.37);
 e=max(e,smoothstep(.16,.34,cm)*(nearC>.5?1.:.55));e=max(e,step(.2,am)*(waterE>.5?.5:1.));
 vec3 PAPER=grade>1.5?vec3(.86,.85,.82):vec3(.955,.925,.85);
 vec3 col;float fog=0.;
 if(sky){col=vec3(1.)*(.965+.06*pS.r);}
 else{col=clamp(c0.rgb,0.,1.);col=pow(col,vec3(1./2.2));float l=dot(col,vec3(.3,.59,.11));
  col=mix(vec3(.16,.15,.15)+col*.3,col,smoothstep(.03,.38,l));col=mix(col,vec3(l),ch>.5?.05:.18);
  col*=mix(1.,.94+.12*nz.r,ch>.5?.4:1.);col*=1.-.07*smoothstep(.5,.85,nl.g)*(ch>.5?.3:1.);
  float fb=smoothstep(.7,.95,nz.b)*(ch>.5?.08:.12)*(1.-l*.4);col=mix(col,vec3(1.),fb);
  fog=smoothstep(cdist*1.6,cdist*3.2,length(P-camP))*.9;col=mix(col,vec3(1.),fog);}
 col*=PAPER;
 float la=e*(nearC>.5?.95:mix(.35,1.,smoothstep(.18,.5,nz.b))*mix(.7,1.,nl.r))*(1.-fog);
 vec3 ink=nearC>.5?vec3(.09,.08,.08):vec3(.16,.16,.17);col=mix(col,ink,clamp(la*(nearC>.5?1.:.55),0.,1.));
 if(grade>1.5)col*=vec3(.80,.84,.94);else if(grade>.5)col*=vec3(1.02,.98,.9);
 vec2 q=vUv-.5;col*=1.-.18*pow(length(q)*1.35,3.);
 gl_FragColor=vec4(col,1.);}`, depthTest: false, depthWrite: false,
  });
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  const size = new THREE.Vector2(), M = new THREE.Matrix4();
  return {
    mat, render(scene, camera) {
      ren.getDrawingBufferSize(size);
      if (RT.width !== size.x || RT.height !== size.y) { RT.setSize(size.x, size.y); mat.uniforms.res.value.copy(size); mat.uniforms.pxs.value = Math.max(.8, size.y / 850); }
      const U = mat.uniforms; U.ivp.value.copy(camera.matrixWorld).multiply(M.copy(camera.projectionMatrixInverse)); U.camP.value.copy(camera.position); U.near.value = camera.near; U.far.value = camera.far;
      ren.setClearColor(0xffffff, 0); ren.setRenderTarget(RT); ren.clear(); ren.render(scene, camera); ren.setRenderTarget(null); ren.render(sc, cam);
    }
  };
}
