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
