// The Guandu world: one three.js scene with five small sets on a plain (Cao's camp + trench, Yuan's camp + mound,
// the Wuchao depot, the river bank, Cao's tent), built on the bridge template's sky / light rig / card pipeline.
import * as THREE from "three";
import { Batch, boxGeo, V, lam, quad, Kit } from "./build";
import { beam, rep, ctex, stoneHD, grassHD, roofHD, planksHD, cloudHD } from "./paint";
import { Pen } from "./toon";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage } from "./cast";
import { FPS, SHOTS, camAt, ShotDef, V3, CAO, GATE_Z, TRENCH, MOUND, MOUND_H, TOWER_H, TREB, YUAN, WU, RIVER, TENT, BRAZIER, CHEST, SILOS, EV,
  fireK, towerK, boatZ, LT, easeOut, clamp01 } from "./story";

export const loadKit = (): Promise<Kit> => Promise.resolve({});

const beamBetween = (a: THREE.Vector3, b: THREE.Vector3, th: number) => {
  const g = new THREE.BoxGeometry(th, a.distanceTo(b), th);
  const m = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5),
    new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()), V(1, 1, 1));
  return g.applyMatrix4(m);
};
const quadUp = (x0: number, x1: number, z0: number, z1: number, u = 1, v = 1, y = 0) => quad(V(x0, y, z1), V(x1, y, z1), V(x1, y, z0), V(x0, y, z0), u, v);
const at = (x: number, y: number, z: number, ry = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
/** sun disc (solid, soft rim) and the flat golden halo (lighting.md 6 / depth.md 6.4: r50 13-26 % of the frame width) */
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const smokeTex = () => ctex("smoke", 256, 256, (g) => {
  const p = new Pen(g);
  for (const [x, y, r, c] of [[90, 150, 60, "#8f8d96"], [150, 120, 70, "#a3a1aa"], [170, 165, 55, "#8f8d96"], [120, 100, 50, "#b4b2ba"]] as const) p.ell(x, y, r, r * 0.85, c, 0);
});


type Mats = Record<string, THREE.Material>;

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private smoke: { m: THREE.Mesh; mat: THREE.MeshLambertMaterial; top: V3; k: number }[] = [];
  private tower = new THREE.Group(); private arm = new THREE.Group(); private boat = new THREE.Group(); private hole: THREE.Mesh;
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph = new THREE.Sphere();

  constructor(_kit: Kit) {
    const R = this.root, M: Mats = {};
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK);
      this.clouds.push(m); R.add(m);
    }


    // ---- materials ----
    M.grass = lam("grassHD", () => ({ map: grassHD() }));
    M.dirt = lam("dirt", () => ({ color: "#cfae7c" }));
    M.earth = lam("earth", () => ({ color: "#a9825a" }));
    M.pit = lam("pit", () => ({ color: "#6f5238" }));
    M.wood = lam("wood", () => ({ map: beam() }));
    M.plank = lam("planksHD", () => ({ map: planksHD() }));
    M.canvas = lam("canvas", () => ({ color: "#efe3c8" }));
    M.red = lam("clothRed", () => ({ color: "#b8322e" }));
    M.yellow = lam("clothYel", () => ({ color: "#e2a61c" }));
    // banners are unlit painted faces (lit by a side sun they went grey-purple)
    M.fred = new THREE.MeshBasicMaterial({ color: "#c93a32", side: THREE.DoubleSide }); M.fyel = new THREE.MeshBasicMaterial({ color: "#f0b828", side: THREE.DoubleSide });
    M.mud = lam("mud", () => ({ color: "#dcc59a" }));
    M.thatch = lam("thatch", () => ({ map: roofHD("#d2a850") }));
    M.stone = lam("stoneG", () => ({ map: stoneHD("stoneG", ["#b9b3aa", "#aaa49b", "#c4beb5", "#a09a91"], "#7d776f") }));
    M.iron = twoTone(new THREE.MeshPhongMaterial({ color: "#3d414c", specular: "#8a8a8a", shininess: 60 }), 0.15);
    M.water = lam("riverFlat", () => ({ color: "#2f8fc4" }));
    M.leaf = lam("leaf", () => ({ color: "#5aa64a" })); M.leaf2 = lam("leaf2", () => ({ color: "#4a9142" }));
    M.bark = lam("bark", () => ({ color: "#8a5a3c" }));
    M.hill = lam("hill", () => ({ color: "#7fb35c" }));

    const b = new Batch();
    // ---- ground: grass plain with Cao's long trench cut into it ----
    const [tz0, tz1] = TRENCH, TD = 1.5, TX = 34;
    b.add(quadUp(-900, 900, -900, tz0, 450, 220), M.grass);
    b.add(quadUp(-900, 900, tz1, 900, 450, 228), M.grass);
    b.add(quadUp(-900, -TX, tz0, tz1, 216, 0.75), M.grass); b.add(quadUp(TX, 900, tz0, tz1, 216, 0.75), M.grass);
    b.add(quadUp(-TX, TX, tz0, tz1, 1, 1, -TD), M.pit);
    b.add(quad(V(-TX, -TD, tz0), V(TX, -TD, tz0), V(TX, 0, tz0), V(-TX, 0, tz0)), M.earth);
    b.add(quad(V(TX, -TD, tz1), V(-TX, -TD, tz1), V(-TX, 0, tz1), V(TX, 0, tz1)), M.earth);
    b.add(quad(V(-TX, -TD, tz1), V(-TX, -TD, tz0), V(-TX, 0, tz0), V(-TX, 0, tz1)), M.earth);
    b.add(quad(V(TX, -TD, tz0), V(TX, -TD, tz1), V(TX, 0, tz1), V(TX, 0, tz0)), M.earth);
    // spoil heaps along the trench lip
    for (let x = -TX + 1; x < TX; x += 2.3) { const g = new THREE.SphereGeometry(0.75 + 0.3 * hh(x), 7, 5, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1.3, 0.55, 0.8); b.add(g, M.earth, at(x, 0, tz0 - 0.9 + 0.3 * hh(x, 2))); }
    // trodden earth in the camps
    b.add(quadUp(-40, 40, -74, GATE_Z, 1, 1, 0.02), M.dirt);
    b.add(quadUp(-30, 30, YUAN[2] - 6, YUAN[2] + 34, 1, 1, 0.02), M.dirt);
    b.add(quadUp(WU[0] - 26, WU[0] + 26, -8, 44, 1, 1, 0.02), M.dirt);
    // river (Yellow River bank): sand, then water
    b.add(quadUp(RIVER[0] - 150, RIVER[0] + 150, 20, 26, 1, 1, 0.02), M.dirt);
    b.add(quadUp(RIVER[0] - 150, RIVER[0] + 150, 26, 420, 1, 1, 0.04), M.water);

    // ---- pieces ----
    const log = (x: number, z: number, h = 2.5, r = 0.2) => {
      b.add(new THREE.CylinderGeometry(r, r, h, 6), M.wood, at(x, h / 2, z));
      b.add(new THREE.ConeGeometry(r, 0.45, 6), M.wood, at(x, h + 0.225, z));
    };
    const palisade = (x0: number, x1: number, z: number, gap?: [number, number]) => {
      for (let x = x0; x <= x1; x += 0.46) if (!gap || x < gap[0] || x > gap[1]) log(x, z + 0.06 * Math.sin(x * 3), 2.3 + 0.35 * hh(x));
      b.add(boxGeo(V(x0, 1.5, z - 0.26), V(gap ? gap[0] : x1, 1.68, z - 0.2)), M.wood);
      if (gap) b.add(boxGeo(V(gap[1], 1.5, z - 0.26), V(x1, 1.68, z - 0.2)), M.wood);
    };
    const flag = (x: number, z: number, h: number, mat: THREE.Material, w = 1.5) => {
      b.add(new THREE.CylinderGeometry(0.06, 0.06, h, 5), M.wood, at(x, h / 2, z));
      const g = new THREE.BufferGeometry(); // swallow-tail banner
      g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, w, 0.12, 0, w * 0.72, -0.45, 0, 0, 0, 0, w * 0.72, -0.45, 0, w, -1.0, 0, 0, 0, 0, w, -1.0, 0, 0, -0.9, 0], 3));
      g.computeVertexNormals();
      b.add(g, mat, at(x + 0.06, h - 0.1, z));
    };
    const tent = (x: number, z: number, r: number, h: number, trim: THREE.Material) => {
      const c = new THREE.ConeGeometry(r, h, 8); b.add(c, M.canvas, at(x, h / 2, z, hh(x, z)));
      b.add(new THREE.ConeGeometry(r * 0.32, h * 0.3, 8), trim, at(x, h * 0.87, z));
      b.add(boxGeo(V(x - 0.32, 0, z - r * 0.93), V(x + 0.32, h * 0.42, z - r * 0.86)), M.pit); // door flap toward -z
    };
    const hall = (x: number, z: number, w: number, d: number, h: number, trim: THREE.Material, face: number) => { // command tent
      b.add(boxGeo(V(x - w / 2, 0, z - d / 2), V(x + w / 2, h, z + d / 2)), M.canvas);
      const roof = new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 0.5, h * 0.8, 4); roof.rotateY(Math.PI / 4); roof.scale(1, 1, d / w);
      b.add(roof, trim, at(x, h + h * 0.4, z));
      b.add(boxGeo(V(x - 0.9, 0, z + face * (d / 2 + 0.01) - 0.02), V(x + 0.9, h * 0.8, z + face * (d / 2 + 0.01) + 0.02)), M.pit);
    };
    const tree = (x: number, z: number, s: number) => {
      b.add(new THREE.CylinderGeometry(0.22 * s, 0.3 * s, 2.2 * s, 6), M.bark, at(x, 1.1 * s, z));
      const g1 = new THREE.IcosahedronGeometry(1.7 * s, 1); g1.scale(1, 0.85, 1); b.add(g1, hh(x, z) > 0.5 ? M.leaf : M.leaf2, at(x, 3.2 * s, z));
      b.add(new THREE.IcosahedronGeometry(1.1 * s, 1), M.leaf, at(x + 0.9 * s, 2.6 * s, z + 0.4 * s));
    };
    const mound = (x: number, z: number) => { const g = new THREE.CylinderGeometry(3.0, 6.4, MOUND_H, 7); b.add(g, M.earth, at(x, MOUND_H / 2, z, 0.3)); };
    const towerGeo = (add: (g: THREE.BufferGeometry, m: THREE.Material) => void) => {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(boxGeo(V(sx * 1.25 - 0.12, 0, sz * 1.25 - 0.12), V(sx * 1.25 + 0.12, TOWER_H + 1.0, sz * 1.25 + 0.12)), M.wood);
      add(boxGeo(V(-1.6, TOWER_H - 0.16, -1.6), V(1.6, TOWER_H, 1.6), 0, true), M.plank);
      for (const sz of [-1, 1]) add(boxGeo(V(-1.5, TOWER_H + 0.55, sz * 1.5 - 0.05), V(1.5, TOWER_H + 0.67, sz * 1.5 + 0.05)), M.wood);
      for (const sx of [-1, 1]) add(boxGeo(V(sx * 1.5 - 0.05, TOWER_H + 0.55, -1.5), V(sx * 1.5 + 0.05, TOWER_H + 0.67, 1.5)), M.wood);
      for (const sx of [-1, 1]) add(beamBetween(V(sx * 1.25, 0.3, -1.25), V(sx * 1.25, TOWER_H - 0.3, 1.25), 0.1), M.wood);
      add(beamBetween(V(-1.25, 0.3, -1.25), V(1.25, TOWER_H - 0.3, -1.25), 0.1), M.wood);
    };

    // ---- Cao's camp (south, z < GATE_Z) ----
    palisade(-40, 40, GATE_Z, [-4.2, 4.2]);
    for (const sx of [-1, 1]) { log(sx * 4.5, GATE_Z, 4.4, 0.28); flag(sx * 4.5, GATE_Z - 0.3, 6.6, M.fred); }
    b.add(boxGeo(V(-4.9, 3.7, GATE_Z - 0.2), V(4.9, 4.05, GATE_Z + 0.2), 0, true), M.wood);
    for (const [x, z, r] of [[-9, -33, 2.2], [9.5, -41, 2.3], [-13, -42, 2.4], [-7, -52, 2.2], [8, -53, 2.2], [-17, -31, 2.1], [19, -47, 2.3], [-21, -50, 2.4], [15, -60, 2.3], [-12, -62, 2.2], [26, -36, 2.2], [-27, -40, 2.2]])
      tent(x, z, r, r * 1.35, M.red);
    hall(0, -52.5, 9, 6, 3.0, M.red, 1);
    flag(-5.6, -50, 6, M.fred); flag(5.6, -50, 6, M.fred);
    // chest of letters + brazier in front of the command tent
    b.add(boxGeo(V(CHEST[0] - 0.75, 0, CHEST[2] - 0.45), V(CHEST[0] + 0.75, 0.62, CHEST[2] + 0.45), 0), M.wood);
    b.add(boxGeo(V(CHEST[0] - 0.8, 0.62, CHEST[2] - 0.5), V(CHEST[0] + 0.8, 0.72, CHEST[2] + 0.5), 0), M.iron);
    b.add(new THREE.CylinderGeometry(0.42, 0.26, 0.4, 10), M.iron, at(BRAZIER[0], 0.72, BRAZIER[2]));
    for (let k = 0; k < 3; k++) b.add(beamBetween(V(BRAZIER[0] + 0.2 * Math.cos(k * 2.1), 0.55, BRAZIER[2] + 0.2 * Math.sin(k * 2.1)), V(BRAZIER[0] + 0.42 * Math.cos(k * 2.1), 0, BRAZIER[2] + 0.42 * Math.sin(k * 2.1)), 0.06), M.iron);
    // stone thrower frame (the arm is its own group)
    const ty = Math.atan2(MOUND[0] - TREB[0], MOUND[2] - TREB[2]);
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      b.add(beamBetween(V(sx * 0.95, 3.3, 0), V(sx * 0.95, 0, sz * 1.9), 0.2), M.wood, at(TREB[0], 0, TREB[2], ty));
    b.add(boxGeo(V(-1.2, 0, -2.1), V(-0.7, 0.22, 2.1)), M.wood, at(TREB[0], 0, TREB[2], ty));
    b.add(boxGeo(V(0.7, 0, -2.1), V(1.2, 0.22, 2.1)), M.wood, at(TREB[0], 0, TREB[2], ty));
    for (let k = 0; k < 5; k++) b.add(new THREE.IcosahedronGeometry(0.42, 0), M.stone, at(TREB[0] + 2.6 + (k % 3) * 0.75, 0.35 + (k > 2 ? 0.55 : 0), TREB[2] - 2.2 + (k % 2) * 0.5));

    // ---- Yuan's line (north): mounds with archer towers, the big camp behind ----
    for (const [x, z] of [[MOUND[0], MOUND[2]], [-30, 16], [9, 17], [28, 15]]) mound(x, z);
    for (const [x, z] of [[-30, 16], [9, 17], [28, 15]]) towerGeo((g, m) => b.add(g, m, at(x, MOUND_H, z)));
    for (let r = 0; r < 9; r++) for (let c = 0; c < 15; c++) {
      const x = -77 + c * 11 + (r % 2) * 5 + (hh(r, c) - 0.5) * 3, z = YUAN[2] + 4 + r * 10.5 + (hh(c, r) - 0.5) * 3;
      if (Math.abs(x) < 15 && z < YUAN[2] + 34) continue; // parade ground
      tent(x, z, 2.5, 3.4, M.yellow);
      if ((r + c) % 4 === 0) flag(x + 3, z + 1, 5.5, M.fyel);
    }
    hall(0, YUAN[2] + 42, 12, 8, 3.6, M.yellow, -1);
    for (const sx of [-1, 1]) { flag(sx * 11, YUAN[2] + 2, 7.5, M.fyel, 1.9); flag(sx * 7.5, YUAN[2] + 38, 7, M.fyel); }

    // ---- Wuchao: thatched grain silos, sacks ----
    for (const [x, z] of SILOS) {
      b.add(new THREE.CylinderGeometry(2.0, 2.2, 2.4, 12), M.mud, at(x, 1.2, z));
      b.add(new THREE.ConeGeometry(2.75, 1.9, 12), M.thatch, at(x, 3.35, z));
      for (let k = 0; k < 3; k++) { const g = new THREE.SphereGeometry(0.42, 7, 5); g.scale(1.25, 0.7, 0.9); b.add(g, M.canvas, at(x + 1.2 + k * 0.5, 0.3 + (k === 1 ? 0.5 : 0), z - 2.4 + (k % 2) * 0.2, k)); }
    }
    palisade(WU[0] - 22, WU[0] + 22, 40.5);
    for (const sx of [-1, 1]) flag(WU[0] + sx * 13.5, 10, 6.5, M.fyel);

    // ---- far hills + trees ----
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, d = 330 + 90 * hh(i), cx = [0, WU[0], RIVER[0]][i % 3];
      const g = new THREE.SphereGeometry(60 + 50 * hh(i, 2), 12, 6, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1.6, 0.3 + 0.2 * hh(i, 3), 1);
      const hx = cx + Math.cos(a) * d, hz = Math.sin(a) * d;
      if (i % 3 === 2 && Math.sin(a) > 0.1) continue; // the river side stays open water
      if ([0, WU[0], RIVER[0]].some((sx) => Math.hypot(hx - sx, hz) < 300) || (Math.abs(hx - RIVER[0]) < 330 && hz > 0)) continue;
      b.add(g, M.hill, at(hx, -1, hz));
    }
    for (let i = 0; i < 110; i++) {
      const cx = [0, WU[0], RIVER[0]][i % 3], x = cx + (hh(i, 4) - 0.5) * 220, z = (hh(i, 5) - 0.5) * 260;
      const clear = i % 3 === 0 ? Math.abs(x) < 85 && z > -80 && z < 140 : i % 3 === 1 ? Math.abs(x - cx) < 34 && z > -50 && z < 52 : z > 12 || Math.abs(x - cx) < 12;
      if (!clear) tree(x, z, 0.9 + 0.7 * hh(i, 6));
    }
    b.build(R);

    // ---- dynamic pieces ----
    const grp = (g: THREE.Group, fn: (add: (geo: THREE.BufferGeometry, m: THREE.Material) => void) => void) => {
      fn((geo, m) => { const mesh = new THREE.Mesh(geo, m); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); });
      R.add(g);
    };
    grp(this.tower, towerGeo);
    this.tower.position.set(MOUND[0], MOUND_H, MOUND[2]);
    grp(this.arm, (add) => {
      add(boxGeo(V(-0.11, -0.11, -2.0), V(0.11, 0.11, 5.2), 0, true), M.wood);
      add(boxGeo(V(-0.55, -1.3, -2.5), V(0.55, -0.1, -1.5), 0, true), M.stone); // counterweight
      add(boxGeo(V(-1.0, -0.09, -0.09), V(1.0, 0.09, 0.09), 0, true), M.iron); // axle
    });
    this.arm.position.set(TREB[0], 3.3, TREB[2]); this.arm.rotation.order = "YXZ"; this.arm.rotation.y = ty + Math.PI;
    grp(this.boat, (add) => {
      add(boxGeo(V(-1.0, 0, -1.7), V(1.0, 0.42, 1.7), 0, true), M.wood);
      const bow = new THREE.ConeGeometry(0.72, 1.3, 4); bow.rotateX(Math.PI / 2); bow.rotateZ(Math.PI / 4); bow.scale(1.38, 0.42, 1);
      add(bow.clone().translate(0, 0.21, 2.3), M.wood);
    });
    // the tunnel mouth in the trench floor
    this.hole = new THREE.Mesh(new THREE.CircleGeometry(1.1, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#1a120c" }));
    this.hole.position.set(0.3, -TD + 0.02, -15.25); R.add(this.hole);
    // smoke over the depot
    const smokeT = smokeTex();
    SILOS.forEach(([x, z], i) => {
      for (let k = 0; k < 3; k++) {
        const mat = new THREE.MeshLambertMaterial({ map: smokeT, transparent: true, depthWrite: false });
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
        m.layers.set(NOINK);
        this.smoke.push({ m, mat, top: [x, 6 + (i % 3), z], k: (k + hh(i)) / 3 }); R.add(m);
      }
    });
  }

  /** camera-relative sun, frozen per shot: the shot's mean view direction turned by az toward screen right, lifted by el */
  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const ss = s as ShotDef & { sunAz?: number; sunEl?: number };
    const az = THREE.MathUtils.degToRad(ss.sunAz ?? L.az), el = THREE.MathUtils.degToRad(ss.sunEl ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az); // screen right = (-fz, fx)
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }



  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], L = LIGHTS[s.light];
    // ---- camera ----
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK); // sky, clouds, smoke and sun sprites live on the no-ink layer but are still rendered
    // ---- light rig (lighting.md 9.4): camera-relative sun frozen per shot, two-tone uniforms, shadow fit ----
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30); // el 7: 2 m cards throw ~16 m shadows, houses much longer
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0; // not used by the two-tone shading
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    // ---- sky, fog (colour = horizon colour, linear fogNear -> fogFar), sun disc + halo, clouds ----
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
    }

    // ---- set pieces ----
    const tk = id === 5 ? towerK(t) : id > 5 ? 1 : 0;
    this.tower.rotation.x = -1.35 * easeOut(tk); this.tower.position.y = MOUND_H - 0.8 * tk; this.tower.visible = id <= 5 || true;
    const ak = id === 5 ? easeOut((t - EV.throwAt) / 0.16) : id > 5 ? 1 : 0;
    this.arm.rotation.x = 0.85 - 1.9 * ak + (ak >= 1 && id === 5 ? 0.12 * Math.sin((t - EV.throwAt) * 14) * Math.exp(-(t - EV.throwAt) * 3) : 0);
    this.hole.visible = id === 6 && t > EV.pop - 0.02;
    this.boat.visible = id === 15; this.boat.position.set(RIVER[0], 0.02 + 0.04 * Math.sin(t * 3), boatZ(t));
    const fk = fireK(id, t);
    for (const sm of this.smoke) {
      sm.m.visible = fk > 0.05;
      const u = (t * 0.16 + sm.k) % 1, sz = (3 + u * 10) * fk;
      sm.m.position.set(sm.top[0] - u * 9, sm.top[1] + u * 22, sm.top[2] + 1 + u * 3);
      sm.m.scale.set(sz, sz, 1); sm.m.quaternion.copy(cam.quaternion);
      sm.mat.opacity = 0.8 * (1 - u) ** 1.2;
    }
    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right });
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint); // legacy emissive card until the CHAR agent's cardShade lands
      a.mesh.castShadow = L.actorShadow; // day: soft contact blobs instead (CHAR agent)
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e = this.fx(fi++);
      e.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e.use(!!p.soft); e.mat.color.setScalar(p.gain ?? 1); e.soft.color.setScalar(p.gain ?? 1);
      e.mesh.visible = true;
      e.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e.mesh.quaternion.copy(cam.quaternion); e.mesh.rotateZ(p.rot ?? 0); }
      e.mesh.scale.set(p.w, p.h, 1);
      fused.push(e);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e of fused) e.bind();
    return focus;
  }

}
