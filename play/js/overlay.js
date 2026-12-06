// 大地图态势：两家控制区淡色晕染（随部队进退伸缩）+ 粮道流动线（烧粮后断流变灰）
import * as THREE from 'three';
import { S, SIDE, tokenAt, lerp, clamp, sst } from './data.js';
import { T as TER, groundY } from './terrain.js';
import { C, project } from './camera.js';

const NX = 96, NZ = 120;
export const OV = { tex: null, mesh: null, last: -1e9, lastBeat: null, routes: [] };

export function buildOverlay(scene) {
  // ── 控制区：一张小纹理，贴在地形同一张网格上 ──
  const geo = TER.mesh.geometry; geo.computeBoundingBox();
  const bb = geo.boundingBox; OV.bb = bb;
  OV.data = new Uint8Array(NX * NZ * 4);
  OV.tex = new THREE.DataTexture(OV.data, NX, NZ, THREE.RGBAFormat); OV.tex.magFilter = OV.tex.minFilter = THREE.LinearFilter; OV.tex.needsUpdate = true;
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: OV.tex }, a: { value: 0 } }, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform sampler2D map; uniform float a; varying vec2 vU;
      void main(){ vec4 c=texture2D(map,vU); float e=c.a; float edge=smoothstep(.05,.22,e)*(1.-smoothstep(.22,.5,e)); // 交界处描一道稍深的边
        gl_FragColor=vec4(c.rgb*(1.-.25*edge), a*(min(e,.55)*0.26+edge*.16)); }`,
  });
  OV.mesh = new THREE.Mesh(geo, mat); OV.mesh.position.copy(TER.mesh.position); OV.mesh.renderOrder = -4; scene.add(OV.mesh);
  // ── 粮道 ──
  for (const r of S.D.routes || []) {
    const n = 64, pos = new Float32Array((n + 1) * 2 * 3), al = new Float32Array((n + 1) * 2), idx = [];
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('along', new THREE.BufferAttribute(al, 1)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      uniforms: { c: { value: new THREE.Color(SIDE[r.side]) }, a: { value: 0 }, off: { value: 0 }, dead: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'attribute float along; varying float vA; void main(){ vA=along; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 c; uniform float a, off, dead; varying float vA;
        void main(){ float f=fract(vA-off); float dash=smoothstep(.0,.08,f)*(1.-smoothstep(.5,.58,f)); vec3 col=mix(c,vec3(.45,.43,.4),dead);
          gl_FragColor=vec4(col, a*mix(dash,.35,dead*.6)); }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = -2; mesh.frustumCulled = false; scene.add(mesh);
    const at = ([aid, i, dl = 0]) => { const b = S.acts.find(x => x.id === aid).beats[i]; return b.t0 + dl; };
    OV.routes.push({ r, mesh, n, t0: at(r.start), cut: r.cut ? at(r.cut) : null, t1: r.end ? at(r.end) : S.TOTAL });
  }
}

const P = id => S.P[id];
function endPoint(spec, t) { if (spec.tok) { const st = tokenAt(S.tok[spec.tok], t); return st; } return P(spec.place || spec); }

function paintTerritory(t) {
  const bb = OV.bb, W = bb.max.x - bb.min.x, H = bb.max.z - bb.min.z, src = [];
  for (const o of Object.values(S.tok)) {
    const st = tokenAt(o, t); if (st.vis < 0.5) continue; if (S.P[st.place] && S.P[st.place].offmap && !st.moving) continue;
    src.push([st.x, st.z, st.side, 0.55 + 0.22 * Math.min(5, st.size || 2), 20 + 3 * Math.min(5, st.size || 2)]);
  }
  for (const p of Object.values(S.P)) if (p.side && !p.offmap && !p.minor) src.push([p.x, p.z, p.side, 0.45, 22]);
  const sides = [...new Set(src.map(s => s[2]))], col = sides.map(s => new THREE.Color(SIDE[s]));
  const prior = S.D.territory && S.D.territory.river && S.bankDist; // 官渡：黄河以北归袁、以南归曹，作为底色
  const sc = new Float32Array(sides.length), d = OV.data;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = bb.min.x + (i + 0.5) / NX * W, z = bb.max.z - (j + 0.5) / NZ * H;
    sc.fill(0);
    if (prior) { const bd = S.bankDist(x, z); for (let k = 0; k < sides.length; k++) { const pr = S.D.territory.river[sides[k]]; if (pr) sc[k] += 0.5 * sst(-4, 14, bd * pr); } }
    for (const s of src) { const dx = x - s[0], dz = z - s[1], q = (dx * dx + dz * dz) / (s[4] * s[4]); if (q < 9) sc[sides.indexOf(s[2])] += s[3] * Math.exp(-q); }
    let a = -1, b = -1; for (let k = 0; k < sides.length; k++) { if (a < 0 || sc[k] > sc[a]) { b = a; a = k; } else if (b < 0 || sc[k] > sc[b]) b = k; }
    const o = (j * NX + i) * 4, top = a < 0 ? 0 : sc[a], sec = b < 0 ? 0 : sc[b];
    const e = clamp((top - sec) * 0.9, 0, 1) * sst(0.08, 0.35, top);
    if (a >= 0) { d[o] = col[a].r * 255; d[o + 1] = col[a].g * 255; d[o + 2] = col[a].b * 255; } d[o + 3] = e * 255;
  }
  OV.tex.needsUpdate = true;
}

export function updateOverlay(t, stage, snap) {
  const c = C.cur, wide = sst(170, 400, c.d) * (stage ? 0 : 1) * (S.D.territory ? 1 : 0); // 剧本里写了 territory 才画控制区
  OV.mesh.material.uniforms.a.value = lerp(OV.mesh.material.uniforms.a.value, wide, snap ? 1 : 0.1);
  OV.mesh.visible = OV.mesh.material.uniforms.a.value > 0.01;
  if (OV.mesh.visible && (snap || Math.abs(t - OV.last) > 0.4)) { OV.last = t; paintTerritory(t); }
  for (const R of OV.routes) {
    const on = t >= R.t0 && t < R.t1, m = R.mesh; m.visible = on && !stage; if (!m.visible) continue;
    const dead = R.cut !== null ? sst(R.cut, R.cut + 1.5, t) : 0, k = sst(R.t0, R.t0 + 1.2, t) * (1 - sst(R.t1 - 1, R.t1, t)) * (R.cut !== null ? 1 - 0.55 * sst(R.cut + 6, R.cut + 10, t) : 1);
    const A = endPoint(R.r.from, t), B = endPoint(R.r.to, t), pos = m.geometry.attributes.position.array, al = m.geometry.attributes.along.array;
    project((A.x + B.x) / 2, 0, (A.z + B.z) / 2, _p); const w = clamp(2.6 / _p.ppu, 0.35, 6), len = Math.hypot(B.x - A.x, B.z - A.z), period = Math.max(2.5, 16 / _p.ppu);
    const nx = -(B.z - A.z) / (len || 1), nz = (B.x - A.x) / (len || 1), bow = R.r.bow || 0.08;
    for (let i = 0; i <= R.n; i++) {
      const u = i / R.n, mx = (A.x + B.x) / 2 + nx * len * bow, mz = (A.z + B.z) / 2 + nz * len * bow, q = 1 - u;
      const x = q * q * A.x + 2 * q * u * mx + u * u * B.x, z = q * q * A.z + 2 * q * u * mz + u * u * B.z, y = groundY(x, z) + 0.35;
      pos.set([x - nx * w / 2, y, z - nz * w / 2, x + nx * w / 2, y, z + nz * w / 2], i * 6); al[i * 2] = al[i * 2 + 1] = u * len / period;
    }
    m.geometry.attributes.position.needsUpdate = true; m.geometry.attributes.along.needsUpdate = true;
    const U = m.material.uniforms; U.a.value = 0.8 * k; U.dead.value = dead; U.off.value = dead > 0.99 ? (R.cut + 1.5) * 0.6 : t * 0.6; // 断流后虚线停住不动
  }
}
const _p = { x: 0, y: 0, ppu: 1 };
