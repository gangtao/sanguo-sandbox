// 火、烟、尘：粒子在着色器里按时间算位置，拖动时间轴也一致
import * as THREE from 'three';
export const FXT = { value: 0 };
const VS = `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 seed; attribute float ign; uniform float uT, uLife, uH, uR, uSize, uDur; varying float vA; varying float vAge;
void main(){
  float on = step(ign, uT) * (1. - step(ign + uDur, uT));
  float age = fract((uT - ign) / uLife + seed.x);
  vec3 p = position + vec3(sin(seed.y * 6.28) * uR * (0.3 + age), age * uH * (0.6 + seed.z * .8), cos(seed.y * 6.28) * uR * (0.3 + age));
  p.x += age * age * uH * .35; // 风向东吹
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  float grow = smoothstep(0., 6., uT - ign) * (1. - smoothstep(uDur - 6., uDur, uT - ign));
  gl_PointSize = on * grow * uSize * (0.6 + seed.w) * (0.5 + age) * 600. / -mv.z;
  vA = on * grow; vAge = age;
  #include <logdepthbuf_vertex>
}`;
const FS_FIRE = `#include <logdepthbuf_pars_fragment>
varying float vA; varying float vAge;
void main(){
#include <logdepthbuf_fragment>
  float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard;
  vec3 c = mix(vec3(1., .85, .45), vec3(.9, .25, .05), vAge);
  gl_FragColor = vec4(c * 1.6, (1. - d) * (1. - vAge) * vA); }`;
const FS_SMOKE = `#include <logdepthbuf_pars_fragment>
uniform vec3 uC; varying float vA; varying float vAge;
void main(){
#include <logdepthbuf_fragment>
  float d = length(gl_PointCoord - .5) * 2.; if (d > 1.) discard;
  gl_FragColor = vec4(uC, (1. - d) * (1. - d) * sin(vAge * 3.14) * .55 * vA); }`;
// pts: [[x,y,z,ignTime]]，per：每个点的粒子数
export function emitter(scene, pts, { kind = 'fire', per = 12, life = 1.6, h = 8, r = 2, size = 3, dur = 1e7, color = '#2a2420' } = {}) {
  const n = pts.length * per, pos = new Float32Array(n * 3), sd = new Float32Array(n * 4), ig = new Float32Array(n);
  let s = 9; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  pts.forEach((p, i) => { for (let k = 0; k < per; k++) { const j = i * per + k; pos.set([p[0] + (R() - .5) * r, p[1], p[2] + (R() - .5) * r], j * 3); sd.set([R(), R(), R(), R()], j * 4); ig[j] = p[3] ?? -100; } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(sd, 4)); g.setAttribute('ign', new THREE.BufferAttribute(ig, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: FXT, uLife: { value: life }, uH: { value: h }, uR: { value: r }, uSize: { value: size }, uDur: { value: dur }, uC: { value: new THREE.Color(color) } },
    vertexShader: VS, fragmentShader: kind === 'fire' ? FS_FIRE : FS_SMOKE, transparent: true, depthWrite: false,
    blending: kind === 'fire' ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = kind === 'fire' ? 3 : 2; scene.add(o); return o;
}
// 火光：点光源按时间亮起、闪动
export const LIGHTS = [];
export function fireLight(scene, x, y, z, ign, power = 3e4, dist = 400, dur = 1e6) {
  const l = new THREE.PointLight('#ff8a3a', 0, dist, 1.8); l.position.set(x, y, z); scene.add(l); LIGHTS.push({ l, ign, power, dur }); return l;
}
export function updLights(t) { for (const L of LIGHTS) { const a = t - L.ign; L.l.intensity = a < 0 || a > L.dur ? 0 : Math.min(1, a / 4) * L.power * (.8 + .2 * Math.sin(t * 11 + L.ign) * Math.sin(t * 7.3)); } }
// 大火焰：交叉面片组成的火舌，按点燃时间长大、摇曳，加色混合（远近都看得见）
export function flames(scene, items, { dur = 1e6, h = 1 } = {}) { // items: [[x,y,z,ign,size]]
  const parts = [];
  for (let k = 0; k < 3; k++) { const g = new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, .5, 0).rotateY(k * Math.PI / 3); parts.push(g); }
  const base = new THREE.InstancedBufferGeometry(); const m0 = mergeG(parts);
  base.index = m0.index; base.attributes.position = m0.attributes.position; base.attributes.uv = m0.attributes.uv;
  const n = items.length, ip = new Float32Array(n * 4), ig = new Float32Array(n);
  items.forEach((it, i) => { ip.set([it[0], it[1], it[2], it[4] || 4], i * 4); ig[i] = it[3]; });
  base.setAttribute('ipos', new THREE.InstancedBufferAttribute(ip, 4)); base.setAttribute('iign', new THREE.InstancedBufferAttribute(ig, 1)); base.instanceCount = n;
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: FXT, uDur: { value: dur } },
    vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 ipos; attribute float iign; uniform float uT, uDur; varying vec2 vU; varying float vG; varying float vS;
void main(){ float a = uT - iign; float g = smoothstep(0., 5., a) * (1. - smoothstep(uDur - 10., uDur, a)); vG = g; vU = uv; vS = fract(ipos.x * .013 + ipos.z * .029);
  float s = ipos.w * g; vec3 p = position; float fl = .75 + .35 * sin(uT * 8. + vS * 40.) * sin(uT * 5.3 + vS * 17.);
  p.y *= fl * 1.6; p.x += sin(uT * 6. + p.y * 4. + vS * 9.) * .12 * p.y; p.z += cos(uT * 5. + p.y * 3. + vS * 7.) * .12 * p.y; p.x += p.y * p.y * .25;
  vec4 mv = modelViewMatrix * vec4(ipos.xyz + p * s, 1.); gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: `#include <logdepthbuf_pars_fragment>
uniform float uT; varying vec2 vU; varying float vG; varying float vS;
void main(){
#include <logdepthbuf_fragment>
  float x = abs(vU.x - .5) * 2.; float y = vU.y;
  float tongue = 1. - smoothstep(.0, 1., x / max(.05, 1. - y * .95));
  float n = .5 + .5 * sin(y * 14. - uT * 9. + vS * 30.) * sin(vU.x * 9. + uT * 3.);
  float a = tongue * (1. - y) * (.6 + .5 * n) * vG; if (a < .01) discard;
  vec3 c = mix(vec3(1., .9, .55), vec3(1., .35, .05), smoothstep(.1, .7, y)); c = mix(c, vec3(.6, .08, .02), smoothstep(.6, 1., y));
  gl_FragColor = vec4(c * .85 * a, a); }` });
  const mesh = new THREE.Mesh(base, mat); mesh.frustumCulled = false; mesh.renderOrder = 4; scene.add(mesh); return mesh;
}
import { mergeGeometries as mergeG } from 'three/addons/utils/BufferGeometryUtils.js';
