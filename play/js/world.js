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
  const ren = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true, preserveDrawingBuffer: !!shot });
  ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.setSize(innerWidth, innerHeight, false);
  ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFSoftShadowMap;
  ren.toneMapping = THREE.ACESFilmicToneMapping;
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
  const tl = new THREE.TextureLoader();
  const col = await tl.loadAsync('map/color.jpg'); col.colorSpace = THREE.SRGBColorSpace; col.anisotropy = 8;
  const nrm = await tl.loadAsync('map/normal.jpg'); nrm.anisotropy = 8;
  const mat = detailPatch(new THREE.MeshStandardMaterial({ map: col, normalMap: nrm, normalScale: new THREE.Vector2(.7, .7), roughness: .96 }));
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m);
  // 沙盘木框和桌面：拉远时看得到，像摆在桌上的舆图
  const fr = new THREE.MeshStandardMaterial({ color: '#3a2416', roughness: .55 });
  const T = 2500, Y0 = -400, Y1 = 900;
  for (const [w, d, cx, cz] of [[W + 2 * T, T, (B.x0 + B.x1) / 2, B.z0 - T / 2], [W + 2 * T, T, (B.x0 + B.x1) / 2, B.z1 + T / 2], [T, H, B.x0 - T / 2, (B.z0 + B.z1) / 2], [T, H, B.x1 + T / 2, (B.z0 + B.z1) / 2]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, Y1 - Y0, d), fr); b.position.set(cx, (Y0 + Y1) / 2, cz); b.castShadow = b.receiveShadow = true; scene.add(b);
  }
  const tc = document.createElement('canvas'); tc.width = tc.height = 512; const x = tc.getContext('2d'); x.fillStyle = '#4a3020'; x.fillRect(0, 0, 512, 512);
  let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i++) { x.strokeStyle = `rgba(${20 + R() * 40},${10 + R() * 20},5,${.15 + R() * .25})`; x.lineWidth = 1 + R() * 3; x.beginPath(); const y = R() * 512; x.moveTo(0, y); x.bezierCurveTo(170, y + R() * 20 - 10, 340, y + R() * 20 - 10, 512, y + R() * 16 - 8); x.stroke(); }
  const tt = new THREE.CanvasTexture(tc); tt.colorSpace = THREE.SRGBColorSpace; tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(3, 4);
  const table = new THREE.Mesh(new THREE.BoxGeometry(W * 1.6, 2000, H * 1.5), new THREE.MeshStandardMaterial({ map: tt, roughness: .6 }));
  table.position.set((B.x0 + B.x1) / 2, Y0 - 1000, (B.z0 + B.z1) / 2); table.receiveShadow = true; scene.add(table);
  return m;
}

// 水：河道带和湖面。贴地，带一点镜面反光
export const waterMat = new THREE.MeshPhongMaterial({ color: '#40565c', specular: '#5a5a54', shininess: 40, emissive: '#0a1214' });
export function buildWater(scene, RV) {
  for (const r of RV.rivers) {
    const pts = r.pts.map(([lo, la]) => proj(lo, la)), w = r.w * KX * .5, pos = [], idx = [];
    let n = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let nx = -(b[1] - a[1]), nz = b[0] - a[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
      const y = hAt(pts[i][0], pts[i][1]) + 3;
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
    const m = new THREE.Mesh(g, waterMat); m.position.set(cx, hAt(cx, cz) + 3, cz); scene.add(m);
  }
}

// 天光：三种（阴天、斜阳、夜）。参数沿用画风 A
export const LIGHTS = {
  overcast: { hi: 2.2, si: 1.6, hc: '#d8dce0', gc: '#4a4236', sc: '#ece8e0', d: [-.4, 1, .3], sky0: '#9aa0a4', sky1: '#5a6066', fog: '#8a8c88', exp: 1.0, grade: 0 },
  harsh: { hi: 1.5, si: 4.2, hc: '#a8b4c8', gc: '#4a3a2a', sc: '#ffe2b0', d: [-.85, .55, -.25], sky0: '#e8d4b0', sky1: '#8a96a4', fog: '#c8b898', exp: 1.0, grade: 1 },
  dark: { hi: .85, si: .75, hc: '#5a6a98', gc: '#14100c', sc: '#8898c8', d: [-.5, .8, -.4], sky0: '#141822', sky1: '#05060a', fog: '#10131a', exp: 1.0, grade: 2 },
};
export function makeLights(scene) {
  const hemi = new THREE.HemisphereLight('#d8dce0', '#4a4236', 2), sun = new THREE.DirectionalLight('#ece8e0', 2);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = 1;
  scene.add(hemi, sun, sun.target);
  return { hemi, sun };
}

// 后期：调色、暗角、颗粒（画风 A 的冷峻调子）
export function makePost(ren) {
  const RT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const mat = new THREE.ShaderMaterial({
    uniforms: { tC: { value: RT.texture }, grade: { value: 0 }, expo: { value: 1 }, t: { value: 0 }, res: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 vUv;uniform sampler2D tC;uniform float grade,t,expo;uniform vec2 res;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){vec3 c=pow(aces(texture2D(tC,vUv).rgb*expo*1.05),vec3(1./2.2));float L=dot(c,vec3(.3,.59,.11));
 // 0 阴天：冷灰、低饱和；1 斜阳：暖、对比高；2 夜：蓝黑、火光保留饱和
 float sat=grade<.5?.62:grade<1.5?.75:.55;
 vec3 g=mix(vec3(L),c,sat);
 if(grade<.5){g=pow(g,vec3(1.04))*1.08;g*=vec3(.98,.99,1.02);}
 else if(grade<1.5){g=pow(g,vec3(1.12))*1.18;g*=vec3(1.06,.98,.86);}
 else{float fire=smoothstep(.25,.6,c.r-c.b);g=mix(g*vec3(.8,.88,1.1),c*1.2,fire);}
 g=mix(g,g*vec3(.62,.68,.78),smoothstep(.18,0.,L)*.45);
 vec2 q=vUv-.5;g*=1.-.34*pow(length(q*vec2(1.,1.2))*1.3,2.6);
 g+=(hh(gl_FragCoord.xy+fract(t)*91.)-.5)*.035;
 gl_FragColor=vec4(g,1.);}`, depthTest: false, depthWrite: false,
  });
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  const size = new THREE.Vector2();
  return {
    mat, render(scene, camera) {
      ren.getDrawingBufferSize(size);
      if (RT.width !== size.x || RT.height !== size.y) RT.setSize(size.x, size.y);
      ren.setRenderTarget(RT); ren.render(scene, camera); ren.setRenderTarget(null); ren.render(sc, cam);
    }
  };
}
