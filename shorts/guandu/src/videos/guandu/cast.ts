// Our cast as lit flat sprites in the 3D world. Each frame every character asks for a drawing (a key + a draw call);
// the pool keeps one canvas per distinct drawing, so soldiers marching in step share canvases (7 head shapes x 4
// outfits). Characters are yaw-only billboards shaded by cardShade() (scene tint, bright floor, side gradient toward
// the sun, painted crescent in the drawing); standing ones get a soft multiply contact blob. Effects are unlit cards.
// Cards, effects and blobs live on the NOINK layer so the world ink pass never outlines their quads.
import * as THREE from "three";
import {
  Pen, bodyFront, bodySide, INK, SKINS, fxBurst, fxPuff, fxShadow, fxContact, fxFlame, fxArrow, fxRock, fxZ, fxGrowl, fxLetter,
  Outfit, Expr, FrontOpts, SideOpts,
} from "./toon";
import {
  FPS, D0, SHOTS, V3, smooth, clamp01, easeOut, EV, LT, CAO, GATE_Z, TRENCH, MOUND, MOUND_H, TOWER_H, TREB, YUAN, WU, RIVER, TENT, BRAZIER, CHEST,
  SILOS, fireK, raidFront, marchPhase, towerK, rockU, rockPos, TOWER_TOP, fleeZ, boatZ,
} from "./story";
import { LIGHTS } from "./lights";
import { NOINK } from "./ink";
import { cardShade, blobMaterial, CARD_K } from "./cardshade";

// ---------------- canvas pool ----------------
type Entry = { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; w: number; h: number };
export type Req = { key: string; w: number; h: number; k: number; draw: (p: Pen) => void; tex?: THREE.CanvasTexture };
const makeEntry = (w: number, h: number): Entry => {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { cv, tex, w, h };
};
export class Pool {
  private live = new Map<string, Entry>();
  private free: Entry[] = [];
  private reqs: Req[] = [];
  req(key: string, w: number, h: number, k: number, draw: (p: Pen) => void) {
    const r: Req = { key: `${w}x${h}|${key}`, w, h, k, draw };
    this.reqs.push(r);
    return r;
  }
  flush() {
    const want = new Map<string, Req[]>();
    for (const r of this.reqs) { const l = want.get(r.key); if (l) l.push(r); else want.set(r.key, [r]); }
    for (const [key, e] of this.live) if (!want.has(key)) { this.live.delete(key); this.free.push(e); }
    for (const [key, rs] of want) {
      let e = this.live.get(key);
      if (!e) {
        const r = rs[0], i = this.free.findIndex((x) => x.w === r.w && x.h === r.h);
        e = i >= 0 ? this.free.splice(i, 1)[0] : makeEntry(r.w, r.h);
        const g = e.cv.getContext("2d")!;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, e.w, e.h); g.setTransform(r.k, 0, 0, r.k, 0, 0);
        r.draw(new Pen(g));
        e.tex.needsUpdate = true;
        this.live.set(key, e);
      }
      for (const r of rs) r.tex = e.tex;
    }
    this.reqs = [];
  }
}

// ---------------- sprite meshes ----------------
const blank = (() => { const c = document.createElement("canvas"); c.width = c.height = 2; return new THREE.CanvasTexture(c); })();
export const SU = 0.00216; // metres per design unit: 1000 units = 2.16 m
export const SU_SWING = 2.3 / 1830; // swing canvas: rope of 1830 units = 2.3 m
const BODY = (() => { const g = new THREE.PlaneGeometry(600 * SU, 1000 * SU); g.translate(0, (975 - 500) * SU, 0); return g; })();
const CARD = new THREE.PlaneGeometry(1, 1);
/** world roots that hold actors (to find the scene's sun when world.ts does not pass it) */
const ROOTS = new Set<THREE.Object3D>();

/** lit flat character: cardShade() material, receives shadows (dims to the bright floor only), casts its silhouette
 *  when world.ts says so (golden). Drawn after the contact blobs (renderOrder 1). */
export class Actor {
  mesh: THREE.Mesh; mat: THREE.MeshLambertMaterial; dmat: THREE.MeshDepthMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry = BODY) {
    this.mat = cardShade(new THREE.MeshLambertMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide }));
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.customDepthMaterial = this.dmat;
    // rim width is in output pixels: tell the card shader the render height (1920 = 1080 x 1920 frame)
    this.mesh.onBeforeRender = (r) => { const rt = r.getRenderTarget(); CARD_K.uPx.value = (rt ? rt.height : r.domElement.height) / 1920; };
    this.mesh.castShadow = false; this.mesh.receiveShadow = true; this.mesh.visible = false;
    this.mesh.rotation.order = "YXZ"; this.mesh.renderOrder = 1; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
    ROOTS.add(parent);
  }
  bind() { const t = this.r?.tex; if (t) { this.mat.map = t; this.dmat.map = t; } }
}
/** unlit effect card: hard cut-out (ink drawings), soft see-through (dust, mist) or a multiply ground blob */
export class Fx {
  mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; soft: THREE.MeshBasicMaterial; blob: THREE.MeshBasicMaterial; r: Req | null = null;
  constructor(parent: THREE.Object3D) {
    this.mat = new THREE.MeshBasicMaterial({ map: blank, alphaTest: 0.5, side: THREE.DoubleSide });
    this.mat.alphaToCoverage = false; // A2C + MSAA left 1 px sky-depth seams on blurred far cards (POST)
    this.soft = new THREE.MeshBasicMaterial({ map: blank, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.blob = blobMaterial(blank);
    this.mesh = new THREE.Mesh(CARD, this.mat);
    this.mesh.visible = false; this.mesh.layers.set(NOINK);
    parent.add(this.mesh);
  }
  use(soft: boolean) { this.mesh.material = soft ? this.soft : this.mat; }
  bind() {
    const t = this.r?.tex;
    if (!t) return;
    if (this.r!.key.includes("|blob|")) {
      // no mipmaps: at grazing views the mip chain averages the blob with its white surround and it fades out
      if (t.generateMipmaps) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
      this.blob.map = t; this.mesh.material = this.blob; this.mesh.renderOrder = 0.5;
    }
    else { this.mat.map = t; this.soft.map = t; this.mesh.renderOrder = 0; }
  }
}

// ---------------- placements ----------------
export type Place = {
  key: string; draw: (p: Pen) => void; x: number; y: number; z: number;
  scale?: number; mirror?: boolean; yaw?: number; geo?: "body" | "swing"; roll?: number; size?: [number, number, number];
};
export type FxPlace = { gain?: number; key: string; cw: number; ch: number; draw: (p: Pen) => void; x: number; y: number; z: number; w: number; h: number; flat?: boolean; rot?: number; soft?: boolean };
/** sun = world direction TOWARD the sun (optional: when absent the scene's shadow-casting light is used) */
export type CamInfo = { pos: THREE.Vector3; right: THREE.Vector3; sun?: THREE.Vector3 };

const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const q = (v: number, n = 120) => Math.round(v * n) / n;
const vOf = (i: number) => (i * 7 + (i >> 2)) % 4;
/** head-shape seed: 7 shapes, so marching soldiers in step still share canvases */
const seedOf = (i: number) => ((i * 5 + 3) % 7) + 1;
/** drawing resolution by distance: [canvas w, h, scale from the 600 x 1000 design]; sized for the 1440 x 2560 final */
const tier = (d: number): [number, number, number] =>
  d < 3.2 ? [1800, 3000, 3.0] : d < 6.5 ? [1080, 1800, 1.8] : d < 16 ? [480, 800, 0.8] : [240, 400, 0.4];

// ---------------- light ----------------
const SUN = new THREE.Vector3(0.5, 0.75, -0.4).normalize();
const tmp = new THREE.Vector3();
let LNAME: "day" | "golden" = "day";
const sunOf = (root: THREE.Object3D) => {
  let s: THREE.DirectionalLight | null = null;
  root.traverse((o) => { if (!s && o instanceof THREE.DirectionalLight && o.castShadow) s = o; });
  return s as THREE.DirectionalLight | null;
};
/** the sun of the world that is calling: the attached root whose sun target sits on this camera's view axis */
const findSun = (cam: CamInfo, out: THREE.Vector3) => {
  if (cam.sun) return out.copy(cam.sun).normalize();
  let best: THREE.DirectionalLight | null = null, err = Infinity;
  for (const r of ROOTS) {
    if (!r.parent) continue;
    const s = sunOf(r);
    if (!s) continue;
    const d = tmp.copy(s.target.position).sub(cam.pos), e = Math.abs(d.dot(cam.right)) / (d.length() || 1);
    if (e < err) { err = e; best = s; }
  }
  return best ? out.copy(best.position).sub(best.target.position).normalize() : out;
};
/** canvas angle the sun comes FROM on an upright card facing the camera, in 45-degree steps (small texture cache) */
const light2D = (cam: CamInfo, mirror: boolean) => {
  const sx = SUN.dot(cam.right) * (mirror ? -1 : 1), sy = -SUN.y;
  return Math.round(Math.atan2(sy, sx) / (Math.PI / 4)) * (Math.PI / 4);
};

/** front / side view and mirroring for someone at (x, z) walking along (dx, dz); fs = foreshortening of the walk */
const viewOf = (cam: CamInfo, x: number, z: number, dx: number, dz: number) => {
  const tx = cam.pos.x - x, tz = cam.pos.z - z, tl = Math.hypot(tx, tz) || 1;
  const c = (tx * dx + tz * dz) / tl;
  return { side: c < 0.57, mirror: dx * cam.right.x + dz * cam.right.z < 0, fs: Math.round(Math.sqrt(Math.max(0, 1 - c * c)) * 20) / 20 };
};

// ---------------- life: blinks and reaction timing ----------------
/** reference expression and action changes land 0-3 f before the word onset */
const LEAD = 2 / FPS;
/** eyelid 0 open .. 1 shut. Reference: gaps 0.5-2.3 s, 4-frame blink half / shut / shut / half, plus a blink across
 *  every expression swap (the shut frames hide the swap) */
const LID = [0.5, 1, 1, 0.5];
const SWAPS: Record<number, number[]> = {};
const lidAt = (t: number, i: number, swaps: number[] = []) => {
  const f = Math.round(t * FPS);
  for (const ts of swaps) { const k = f - Math.round((ts - LEAD) * FPS) + 1; if (k >= 0 && k < 4) return LID[k]; }
  let s = Math.round(-60 * hh(i, 9));
  for (let n = 0; s <= f && n < 400; n++) {
    const k = f - s;
    if (k >= 0 && k < 4) return LID[k];
    s += Math.round(15 + 54 * hh(i * 31 + n, 13)); // next blink 0.5-2.3 s later
  }
  return 0;
};
const fkey = (o: object) => JSON.stringify(o, (_k, v) => (typeof v === "number" ? q(v) : v));

type Who = { i: number; o: Outfit; okey: string };
/** one character drawing in the 600 x 1000 design space, sized by distance, lit from the scene's sun */
const person = (cam: CamInfo, who: Who, x: number, y: number, z: number, view: { side: boolean; mirror: boolean }, fo: FrontOpts, so: SideOpts, scale = 1): Place & { tierKey: string } => {
  const d = cam.pos.distanceTo(tmp.set(x, y + 1.2, z)) / scale;
  const [w, h, k] = tier(d);
  const mirror = view.side && view.mirror, light = light2D(cam, mirror), seed = seedOf(who.i);
  const f2: FrontOpts = { ...fo, light, seed }, s2: SideOpts = { ...so, light, seed };
  const key = view.side ? `S|${who.okey}|${fkey(s2)}` : `F|${who.okey}|${fkey(f2)}`;
  return {
    key, x, y, z, scale, mirror, tierKey: `${w}`,
    draw: (p) => (view.side ? bodySide(p, who.o, s2) : bodyFront(p, who.o, f2)),
    size: [w, h, k],
  };
};

/** ground shadow under a standing / sitting card (review rounds 2-4), multiply, blue-violet: a TIGHT contact pool right under
 *  the feet (~.5 on screen at the core) so nobody floats, plus by day (cards cast no real shadow) a lighter soft tail
 *  stretched AWAY from the sun, length ~1.6 m / tan(sun elevation), capped. Golden: world.ts casts real card shadows. */
const CONTACT: Record<"day" | "golden", [number, number, number]> = { day: [0.2, 0.21, 0.33], golden: [0.24, 0.2, 0.33] };
const TAIL: [number, number, number] = [0.42, 0.44, 0.62];
const toSrgb = (v: number) => { const c = clamp01(v); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
const hexOf = (c: [number, number, number], k: number) => "#" + c.map((v) => Math.round(255 * toSrgb(1 - (1 - v) * k)).toString(16).padStart(2, "0")).join("");
const blob = (out: Stage, x: number, y: number, z: number, sc = 1, k = 1) => {
  const hl = Math.hypot(SUN.x, SUN.z) || 1, ox = -SUN.x / hl, oz = -SUN.z / hl, rot = Math.atan2(-ox, -oz);
  if (LNAME === "day") {
    const el = Math.asin(Math.min(0.99, Math.max(0.1, SUN.y)));
    const len = Math.min(2.4, Math.max(0.5, 1.6 / Math.tan(el))) * sc, h = len + 0.55 * sc, c = 0.3 * h; // feet at v = .2 of the card
    const tc = hexOf(TAIL, k);
    out.fx.push({ key: `blob|shadow|${tc}`, cw: 128, ch: 256, draw: (p) => fxShadow(p, tc), x: x + ox * c, y: y + 0.018, z: z + oz * c,
      w: 0.72 * sc, h, flat: true, rot });
  }
  const cc = hexOf(CONTACT[LNAME], k);
  out.fx.push({ key: `blob|contact|${cc}`, cw: 128, ch: 128, draw: (p) => fxContact(p, cc), x: x + ox * 0.03 * sc, y: y + 0.022, z: z + oz * 0.03 * sc,
    w: 0.52 * sc, h: 0.4 * sc, flat: true, rot });
};

export type Stage = { places: Place[]; fx: FxPlace[] };
// ---------------- the cast of Guandu ----------------
const RED = "#b8322e", YEL = "#e2a61c", IRON = "#7d858e";
const trooper = (jacket: string, v: number, extra: Partial<Outfit> = {}): Outfit => ({
  jacket, pants: "#4a403c", boots: INK, hat: "helmet", cap: IRON, belt: null, rifle: true, spear: true, skin: SKINS[v % 4],
  ...(v % 4 === 1 ? { moustache: "#2a201a" } : {}), ...extra,
});
const V4 = [0, 1, 2, 3];
const CAO_S = V4.map((v) => trooper(RED, v)), CAO_T = V4.map((v) => trooper(RED, v, { rifle: false })), CAO_F = V4.map((v) => trooper(RED, v, { flag: YEL }));
const YUAN_S = V4.map((v) => trooper(YEL, v)), YUAN_T = V4.map((v) => trooper(YEL, v, { rifle: false })), YUAN_F = V4.map((v) => trooper(YEL, v, { flag: YEL }));
const CAOCAO: Outfit = { jacket: "#8f1d22", dress: "#a8242a", pants: "#3a2a2a", boots: INK, hat: "guan", hair: "#1d1b22", cap: "#1d1b22", moustache: "#1d1b22" };
const YUANSHAO: Outfit = { jacket: "#d39a1c", dress: "#f0c53a", pants: "#4a403c", boots: INK, hat: "guan", hair: "#3a2a22", cap: "#b8322e", moustache: "#3a2a22", build: "stout", skin: SKINS[1] };
const XUYOU: Outfit = { jacket: "#4d6b92", dress: "#6a8cb5", pants: "#3b3f52", boots: INK, hat: "jin", hair: "#2a201a", cap: "#35527a", moustache: "#2a201a", skin: SKINS[2] };
const ZHANGHE = trooper(YEL, 1, { rifle: false, sash: "#b8322e" }), GAOLAN = trooper(YEL, 3, { rifle: false, moustache: "#2a201a" });
const YUANTAN: Outfit = { jacket: YEL, pants: "#4a403c", boots: INK, hat: "jin", hair: "#3a2a22", cap: "#b8322e", skin: SKINS[1] };
const W = (i: number, o: Outfit, okey: string): Who => ({ i, o, okey });
const FRONT = { side: false, mirror: false };

/** standing / sitting / strolling character seen from the front, with a ground shadow */
const put = (cam: CamInfo, out: Stage, who: Who, x: number, y: number, z: number, fo: FrontOpts, scale = 1, shadow = true) => {
  out.places.push(person(cam, who, x, y, z, FRONT, fo, {}, scale));
  if (shadow) blob(out, x, y, z, scale);
};
/** someone walking along (dx, dz): front or side view picked from the camera */
const walk = (cam: CamInfo, out: Stage, who: Who, x: number, z: number, dx: number, dz: number, ph: number, expr: Expr, t: number, lift = 60) => {
  const view = viewOf(cam, x, z, dx, dz);
  out.places.push(person(cam, who, x, D0, z, view, { phase: ph, mode: "march", expr, blink: lidAt(t, who.i), lift },
    { phase: ph, mode: "march", expr, blink: lidAt(t, who.i), stride: view.fs }));
  blob(out, x, D0, z);
};
const flame = (out: Stage, t: number, x: number, y: number, z: number, w: number, h: number, seed: number, gain = 1.7) => {
  if (h < 0.05) return;
  const u = q(((t * 1.3 + seed * 0.31) % 1), 12), sd = seed % 3;
  out.fx.push({ key: `flame${u}|${sd}`, cw: 300, ch: 400, draw: (p) => fxFlame(p, u, sd), x, y: y + h / 2, z, w, h, gain });
};
const puff = (out: Stage, u: number, x: number, y: number, z: number, s: number) => {
  if (u <= 0 || u >= 1) return;
  out.fx.push({ key: `puff${q(u, 20)}`, cw: 300, ch: 300, draw: (p) => fxPuff(p, q(u, 20)), x, y, z, w: s, h: s, soft: true });
};
const burst = (out: Stage, u: number, x: number, y: number, z: number, s: number) => {
  if (u < 0 || u >= 1) return;
  out.fx.push({ key: `burst${q(u, 30)}`, cw: 500, ch: 500, draw: (p) => fxBurst(p, q(u, 30)), x, y, z, w: s, h: s, gain: 1.4 });
};

/** Yuan's ranks in front of his camp (shots 2, 11, 12, 13, 14): 8 files x 9 rows */
const RANKS: [number, number][] = [];
for (let r = 0; r < 9; r++) for (let c = 0; c < 8; c++) RANKS.push([-7.7 + c * 2.2 + (hh(r * 8 + c) - 0.5) * 0.25, YUAN[2] + 6 + r * 2.6 + (hh(r * 8 + c, 2) - 0.5) * 0.3]);
const ranks = (cam: CamInfo, t: number, out: Stage, expr: (i: number) => Expr, opt: { bowls?: boolean; growl?: boolean; dropI?: number } = {}) =>
  RANKS.forEach(([x, z], i) => {
    const v = vOf(i), front = i < 8, bowl = !!opts(opt).bowls && front && i !== opts(opt).dropI;
    const o = bowl ? YUAN_T[v] : i % 5 === 2 ? YUAN_F[v] : YUAN_S[v];
    let tilt = 0, e = expr(i);
    if (i === opt.dropI) { const k = easeOut((t - EV.drop) / 0.4); tilt = q(62 * k, 2); if (k > 0.3) e = "dazed"; }
    put(cam, out, W(i, o, `${bowl ? "yt" : i % 5 === 2 ? "yf" : "ys"}${v}`), x, D0, z,
      { mode: "stand", expr: e, blink: lidAt(t, i), prop: bowl ? "bowl" : null, tilt }, 1, tilt < 30);
    if (opt.growl && i % 3 === 0 && t > EV.hungry) {
      const u = q((t * 1.6 + hh(i)) % 1, 12);
      out.fx.push({ key: `growl${u}`, cw: 300, ch: 200, draw: (p) => fxGrowl(p, u), x: x + 0.45, y: 1.05, z: z - 0.1, w: 0.5, h: 0.33 });
    }
  });
const opts = <T,>(o: T) => o;

/** the Wuchao fire: flames on every silo, sparks */
const fireFx = (id: number, t: number, out: Stage) => {
  const k = fireK(id, t);
  if (k <= 0) return;
  SILOS.forEach(([x, z], i) => {
    const kk = clamp01(k * 1.5 - hh(i) * 0.5), fl = 0.85 + 0.15 * Math.sin(t * 9 + i * 2.1);
    flame(out, t, x, 2.3, z - 0.2, 4.6 * kk, 6.6 * kk * fl, i);
    flame(out, t, x + 1.3, 0, z - 1.9, 2.2 * kk, 3.0 * kk * fl, i + 1);
  });
  for (let n = 0; n < 14; n++) {
    const u = (t * 0.45 + hh(n, 3)) % 1, [x, z] = SILOS[n % SILOS.length];
    out.fx.push({ key: "ember", cw: 40, ch: 40, draw: (p) => p.ell(20, 20, 14, 14, "#ffd35a", 0), x: x + Math.sin(u * 7 + n) * 2.2, y: 4 + u * 13, z: z - 1,
      w: 0.22 * k * (1 - u), h: 0.22 * k * (1 - u), gain: 2.2 });
  }
};
const GUARDS: [number, number][] = [[-5.2, 6.2], [-2.6, 8.3], [0.7, 6.8], [3.4, 8.6], [5.8, 6.0], [-7.6, 9.2]];
const guards = (cam: CamInfo, t: number, out: Stage, awake: boolean) =>
  GUARDS.forEach(([dx, z], i) => {
    const x = WU[0] + dx, v = vOf(i + 1);
    put(cam, out, W(300 + i, YUAN_T[v], `yt${v}`), x, D0, z, { mode: "sit", expr: awake ? "shock" : "neutral", blink: awake ? lidAt(t, 300 + i) : 1 }, 1);
    if (!awake) for (let n = 0; n < 2; n++) {
      const u = (t * 0.5 + n * 0.5 + hh(i)) % 1;
      out.fx.push({ key: "zzz", cw: 200, ch: 200, draw: fxZ, x: x + 0.35 + 0.3 * u, y: 1.25 + 0.8 * u, z: z - 0.05, w: 0.14 + 0.2 * u, h: 0.14 + 0.2 * u, rot: 0.2 });
    }
  });

/** everything with a face in shot `id` at time t */
export const stage = (id: number, t: number, cam: CamInfo): Stage => {
  const out: Stage = { places: [], fx: [] };
  const s = SHOTS[id - 1];
  LNAME = s.light;
  findSun(cam, SUN);
  const bl = (i: number) => lidAt(t, i);
  switch (id) {
    case 1: { // hook: Wuchao burns behind Cao Cao and his torch line
      put(cam, out, W(900, CAOCAO, "cao"), WU[0], D0, 2, { mode: "stand", expr: "grin", prop: "torch", blink: bl(900) }, 1.06);
      for (let i = 0; i < 10; i++) {
        const sx = i % 2 ? 1 : -1, x = WU[0] + sx * (1.5 + (i >> 1) * 1.35), z = 3.2 + ((i >> 1) % 2) * 1.5 + hh(i) * 0.5, v = vOf(i);
        put(cam, out, W(i, CAO_T[v], `ct${v}`), x, D0, z, { mode: "stand", expr: i % 3 ? "grin" : "laugh", prop: "torch", blink: bl(i) });
      }
      fireFx(id, t, out);
      break;
    }
    case 2: case 11: case 12: case 13: {
      const hungry = id === 13 || (id === 12 && t > EV.hungry - LEAD);
      const ex: Expr[] = hungry ? ["nervous", "pained", "dazed", "nervous"] : ["stern", "neutral", "stern", "smile_closed"];
      ranks(cam, t, out, (i) => ex[i % 4], { bowls: id === 13, growl: id === 12 || id === 13, dropI: id === 13 ? 3 : undefined });
      if (id !== 13) {
        const e: Expr = id === 2 ? "smile_closed" : id === 11 ? (t < LT(11, 0.45) ? "smile_closed" : "grin") : t > EV.hungry + 0.25 ? "shock" : "grin";
        put(cam, out, W(901, YUANSHAO, "yuan"), YUAN[0], D0, YUAN[2], { mode: "stand", expr: e, blink: bl(901), look: id === 12 && t > EV.hungry + 0.25 ? -1 : 0,
          wave: id === 11 && t > LT(11, 0.45) ? q(Math.sin(t * 8), 30) : undefined }, 1.08);
      }
      break;
    }
    case 3: case 7: { // Cao's camp: few men, empty bowls (3); two months later, worn out (7)
      const e: Expr = id === 3 ? "nervous" : t < LT(7, 0.55) ? "pained" : "dazed";
      put(cam, out, W(900, CAOCAO, "cao"), CAO[0], D0, CAO[2], { mode: "stand", expr: e, blink: bl(900), headTilt: id === 7 ? q(6 * Math.sin(t * 1.2), 2) : 0 }, 1.06);
      const spots: [number, number][] = [[-1.9, -35.2], [1.8, -35.6], [-3.4, -37.2], [3.3, -37.6], [-0.9, -38.4], [1.2, -38.9]];
      spots.forEach(([x, z], i) => {
        const v = vOf(i + 2);
        if (id === 3) put(cam, out, W(i, CAO_T[v], `ct${v}`), x, D0, z, { mode: "stand", expr: i % 2 ? "nervous" : "pained", prop: "bowl", blink: bl(i) });
        else put(cam, out, W(i, CAO_T[v], `ct${v}`), x, D0, z, { mode: "sit", expr: i % 2 ? "dazed" : "pained", blink: i % 3 === 0 ? 1 : bl(i) });
      });
      break;
    }
    case 4: case 5: { // the mound + tower, arrows; the stone thrower smashes it
      const k = id === 5 ? towerK(t) : 0, top = MOUND_H + TOWER_H;
      [-0.85, 0, 0.85].forEach((dx, i) => {
        const v = vOf(i), dt = Math.max(0, t - EV.hitAt);
        const y = id === 5 && k > 0 ? Math.max(MOUND_H * 0.4, top - 4.9 * dt * dt + 2.5 * dt) : top;
        const x = MOUND[0] + dx + (id === 5 ? dx * 2.2 * k : 0);
        out.places.push(person(cam, W(40 + i, YUAN_T[v], `yt${v}`), x, y, MOUND[2] - 0.3 - (id === 5 ? 1.5 * k : 0), FRONT,
          k > 0 ? { mode: "fall", expr: "shock", tilt: q((i - 1) * 40 * k, 2) } : { mode: "stand", expr: id === 4 ? "grin" : "laugh", blink: bl(40 + i), wave: q(Math.sin(t * 9 + i * 2), 30) }, {}));
      });
      if (id === 4) {
        const men: [number, number][] = [[-2.4, -31.2], [-0.4, -32.4], [1.6, -31.0], [-1.5, -34.0], [0.8, -34.6]];
        men.forEach(([x, z], i) => { const v = vOf(i); put(cam, out, W(i, CAO_S[v], `cs${v}`), x, D0, z, { mode: "stand", expr: t > EV.arrows ? "shock" : "nervous", blink: bl(i), look: 0 }); });
        if (t > EV.arrows - 0.2) for (let n = 0; n < 12; n++) {
          const tx = -5 + (n % 6) * 1.7 + hh(n) * 0.8, tz = -29 - (n % 4) * 1.6, dur = 0.9, u = (t - (EV.arrows - 0.2) - n * 0.11) / dur;
          if (u < 0) continue;
          if (u < 1) {
            const x = MOUND[0] + (tx - MOUND[0]) * u, z = MOUND[2] + (tz - MOUND[2]) * u, y = top + 0.5 + (0.4 - top - 0.5) * u + 7 * u * (1 - u);
            out.fx.push({ key: "arrow", cw: 300, ch: 60, draw: fxArrow, x, y, z, w: 1.1, h: 0.22, rot: -Math.PI / 2 + 0.5 * (1 - 2 * u) });
          } else out.fx.push({ key: "arrow", cw: 300, ch: 60, draw: fxArrow, x: tx, y: 0.36, z: tz, w: 0.95, h: 0.19, rot: -Math.PI / 2 + (hh(n, 5) - 0.5) * 0.5 });
        }
      } else {
        const crew: [number, number][] = [[1.9, -1.4], [-2.2, -0.6], [0.4, -2.6]];
        crew.forEach(([dx, dz], i) => { const v = vOf(i + 1); put(cam, out, W(i, CAO_T[v], `ct${v}`), TREB[0] + dx, D0, TREB[2] + dz, { mode: "stand", expr: t > EV.throwAt ? "laugh" : "grin", blink: bl(i), wave: i === 0 && t > EV.throwAt ? q(Math.sin(t * 9), 30) : undefined }); });
        const u = rockU(t);
        if (t > EV.throwAt + 0.12 && u < 1) { const [x, y, z] = rockPos(u); out.fx.push({ key: "rock", cw: 300, ch: 300, draw: fxRock, x, y, z, w: 1.1, h: 1.1, rot: t * 7 }); }
        burst(out, (t - EV.hitAt) / 0.4, TOWER_TOP[0], TOWER_TOP[1] - 0.5, TOWER_TOP[2] - 1, 5);
        for (let n = 0; n < 5; n++) puff(out, (t - EV.hitAt - n * 0.05) / 0.9, TOWER_TOP[0] + (n - 2) * 1.1, TOWER_TOP[1] - 1 - n * 0.7, TOWER_TOP[2] - 1.2, 3.2);
      }
      break;
    }
    case 6: { // the trench: Cao's men wait on the far edge, the digger pops out below them
      const popped = t > EV.pop - LEAD;
      [-3.2, -1.6, 0, 1.6, 3.2].forEach((x, i) => { const v = vOf(i);
        put(cam, out, W(i, CAO_S[v], `cs${v}`), x, D0, TRENCH[0] - 0.8, { mode: "stand", expr: popped ? (t > EV.pop + 0.5 ? "grin" : "smile") : "neutral", blink: bl(i) }); });
      const k = easeOut((t - EV.pop) / 0.22);
      if (t > EV.pop - 0.05) {
        const e: Expr = t < EV.pop + 0.55 ? "grin" : "shock";
        out.places.push(person(cam, W(50, YUAN_T[1], "yt1"), 0, -1.5 - 1.5 * (1 - k), -15.3, FRONT, { mode: "stand", expr: e, blink: bl(50), wave: t < EV.pop + 0.55 ? 1 : undefined }, {}));
        if (t > EV.pop + 0.35) out.places.push(person(cam, W(51, YUAN_T[2], "yt2"), 1.0, -1.5 - 1.5 * (1 - easeOut((t - EV.pop - 0.35) / 0.22)), -14.9, FRONT, { mode: "stand", expr: "nervous", blink: bl(51) }, {}));
        for (let n = 0; n < 4; n++) puff(out, (t - EV.pop - n * 0.04) / 0.7, -0.6 + n * 0.5, -1.2 + 0.2 * n, -15.6, 1.6);
      } else for (let n = 0; n < 3; n++) puff(out, ((t * 1.5 + n * 0.33) % 1), -0.3 + n * 0.3, -1.4, -15.4, 0.7); // the floor is moving
      break;
    }
    case 8: { // Xu You defects and whispers
      const u = smooth((t - EV.xuIn) / (EV.xuStop - EV.xuIn)), x = 2.6 - 1.75 * u, z = -45.5 + 9.3 * u;
      const said = t > EV.secret - LEAD;
      put(cam, out, W(900, CAOCAO, "cao"), -0.75, D0, CAO[2], { mode: "stand", expr: !said ? (u < 1 ? "stern" : "neutral") : t < EV.secret + 0.7 ? "shock" : "grin", blink: bl(900), look: u > 0.5 ? 1 : 0, facing: 1 }, 1.06);
      put(cam, out, W(902, XUYOU, "xu"), x, D0, z, { mode: u < 1 ? "stroll" : "stand", phase: marchPhase(t * 1.1), expr: said ? "grin" : "smile", blink: bl(902), facing: -1, look: -1,
        wave: said ? q(0.6 + 0.4 * Math.sin(t * 7), 30) : undefined }, 1);
      [[-3.2, -38.4], [3.6, -39]].forEach(([gx, gz], i) => { const v = vOf(i); put(cam, out, W(i, CAO_S[v], `cs${v}`), gx, D0, gz, { mode: "stand", expr: "nervous", blink: bl(i) }); });
      break;
    }
    case 9: guards(cam, t, out, false); break;
    case 10: { // the raid: the column arrives with torches and Yuan's flags, then the depot goes up
      const Fz = raidFront(t), lit = t > EV.fire, ph = marchPhase(t);
      const going = Fz < 2 - 1e-6;
      put(cam, out, W(900, CAOCAO, "cao"), WU[0], D0, Fz, { mode: going ? "stroll" : "stand", phase: ph, expr: lit ? "grin" : "stern", prop: "torch", blink: bl(900) }, 1.06);
      for (let i = 0; i < 20; i++) {
        const row = i >> 2, c = i & 3, x = WU[0] + [-2.4, -0.9, 0.9, 2.4][c] + (hh(i) - 0.5) * 0.1, z = Fz - 1.5 - row * 1.4, v = vOf(i), fl = i % 4 === 1 || i % 4 === 2;
        if (fl) put(cam, out, W(i, CAO_F[v], `cf${v}`), x, D0, z, { mode: going ? "march" : "stand", phase: ph, expr: lit ? "laugh" : "stern", blink: bl(i), lift: 40 });
        else put(cam, out, W(i, CAO_T[v], `ct${v}`), x, D0, z, { mode: going ? "march" : "stand", phase: ph, expr: lit ? "grin" : "stern", prop: "torch", blink: bl(i), lift: 40 });
      }
      guards(cam, t, out, t > EV.fire + 0.3);
      fireFx(id, t, out);
      burst(out, (t - EV.fire) / 0.45, WU[0], 4.5, 14, 9);
      break;
    }
    case 14: { // the generals come over with their hands up; then the camp scatters
      const u = clamp01((t - LT(14)) / (EV.rout - LT(14))), z = -8 - 4.6 * smooth(u), ph = marchPhase(t * 1.1);
      put(cam, out, W(903, ZHANGHE, "zh"), 0.9, D0, z, { mode: u < 1 ? "stroll" : "stand", phase: ph, expr: "nervous", blink: bl(903), wave: q(0.7 + 0.3 * Math.sin(t * 6), 30) }, 1.04);
      put(cam, out, W(904, GAOLAN, "gl"), -0.5, D0, z + 1.1, { mode: u < 1 ? "stroll" : "stand", phase: (ph + 0.5) % 1, expr: "smile", blink: bl(904), wave: q(0.7 + 0.3 * Math.sin(t * 6 + 2), 30) }, 1);
      [[-2.3, 0], [2.9, 1], [-3.8, 2], [4.4, 3]].forEach(([x, i]) => { const v = vOf(i); put(cam, out, W(i, CAO_S[v], `cs${v}`), x, D0, TRENCH[0] - 0.9 - (i % 2) * 0.5, { mode: "stand", expr: i % 2 ? "grin" : "smile", blink: bl(i) }); });
      // the rout
      const dt = t - EV.rout;
      RANKS.forEach(([x0, z0], i) => {
        const v = vOf(i), a = (hh(i, 21) - 0.5) * 2.6 + (x0 < 0 ? -1.2 : 1.2), sp = dt > 0 ? (2.6 + 1.6 * hh(i, 22)) * Math.max(0, dt - hh(i, 23) * 0.25) : 0;
        const dx = Math.sin(a), dz = Math.cos(a) * 0.8 + 0.3, n = Math.hypot(dx, dz), x = x0 + (dx / n) * sp, z = z0 + (dz / n) * sp;
        if (sp > 0) { walk(cam, out, W(i, YUAN_T[v], `yt${v}`), x, z, dx / n, dz / n, marchPhase(t * 1.9 + hh(i)), "shock", t, 90); if (i % 4 === 0) puff(out, ((t * 1.4 + hh(i)) % 1), x - dx * 0.6, 0.35, z - dz * 0.6, 1.3); }
        else put(cam, out, W(i, i % 5 === 2 ? YUAN_F[v] : YUAN_S[v], `${i % 5 === 2 ? "yf" : "ys"}${v}`), x, D0, z, { mode: "stand", expr: "nervous", blink: bl(i) });
      });
      put(cam, out, W(901, YUANSHAO, "yuan"), YUAN[0], D0, YUAN[2], { mode: "stand", expr: "shock", blink: bl(901), look: dt > 0 ? q(Math.sin(t * 9), 2) : 0 }, 1.08);
      break;
    }
    case 15: { // Yuan Shao and his son run for the river, then the boat
      const z = fleeZ(t), ph = marchPhase(t * 2.1), inBoat = t >= LT(15, 0.55) - 1e-6;
      if (!inBoat) {
        put(cam, out, W(901, YUANSHAO, "yuan"), RIVER[0] - 0.55, D0 + 0.06 * Math.abs(Math.sin(ph * 6.283)), z, { mode: "march", phase: ph, expr: "shock", blink: bl(901), tilt: q(5 * Math.sin(ph * 6.283), 2), lift: 90 }, 1.08);
        put(cam, out, W(905, YUANTAN, "tan"), RIVER[0] + 0.75, D0, z - 0.5, { mode: "march", phase: (ph + 0.5) % 1, expr: "nervous", blink: bl(905), lift: 90 }, 0.9);
        for (let n = 0; n < 3; n++) puff(out, ((t * 2 + n * 0.33) % 1), RIVER[0] + (n - 1) * 0.6, 0.3, z - 1.4 - n * 0.4, 1.2);
      } else {
        const bz = boatZ(t), bob = 0.04 * Math.sin(t * 3);
        out.places.push(person(cam, W(901, YUANSHAO, "yuan"), RIVER[0] - 0.45, 0.2 + bob, bz + 0.2, FRONT, { mode: "sit", expr: "pained", blink: bl(901) }, {}, 1.08));
        out.places.push(person(cam, W(905, YUANTAN, "tan"), RIVER[0] + 0.5, 0.2 + bob, bz - 0.5, FRONT, { mode: "sit", expr: "dazed", blink: bl(905) }, {}, 0.9));
      }
      break;
    }
    case 16: { // the letters: one more fire
      const l17 = t > LT(17) - LEAD, tossed = t > EV.toss, done = t > EV.whoosh;
      const e: Expr = !l17 ? (t < LT(16, 0.45) ? "neutral" : "stern") : done ? "grin" : "smile_closed";
      put(cam, out, W(900, CAOCAO, "cao"), TENT[0], D0, TENT[2], { mode: "stand", expr: e, blink: bl(900), look: !l17 ? -1 : 1, facing: l17 ? 1 : -1,
        wave: l17 && !done ? q(clamp01((t - LT(17)) / (EV.toss - LT(17))), 20) : undefined }, 1.06);
      [[-3.3, -46.6], [3.5, -46.9]].forEach(([x, z], i) => { const v = vOf(i + 1); put(cam, out, W(i, CAO_S[v], `cs${v}`), x, D0, z, { mode: "stand", expr: done ? "shock" : "nervous", blink: bl(i), look: i ? -1 : 1 }); });
      // the pile on the chest, then the armful in the air
      const pile = !tossed ? 7 : 2;
      for (let n = 0; n < pile; n++) out.fx.push({ key: "letter", cw: 200, ch: 240, draw: fxLetter, x: CHEST[0] - 0.45 + (n % 4) * 0.3, y: 0.95 + (n >> 2) * 0.22 + 0.03 * (n % 2), z: CHEST[2] - 0.35, w: 0.34, h: 0.41, rot: (hh(n, 7) - 0.5) * 0.9 });
      if (tossed && !done) for (let n = 0; n < 5; n++) {
        const u = clamp01((t - EV.toss - n * 0.015) / (EV.whoosh - EV.toss));
        out.fx.push({ key: "letter", cw: 200, ch: 240, draw: fxLetter, x: TENT[0] + 0.6 + (BRAZIER[0] - TENT[0] - 0.6) * u, y: 1.9 + (0.9 - 1.9) * u + 1.2 * u * (1 - u) + 0.1 * n, z: TENT[2] - 0.3 + (BRAZIER[2] - 0.2 - TENT[2] + 0.3) * u,
          w: 0.3, h: 0.36, rot: t * 9 + n });
      }
      const big = done ? 1 + 2.2 * easeOut((t - EV.whoosh) / 0.3) * (0.75 + 0.25 * Math.exp(-(t - EV.whoosh))) : 1;
      flame(out, t, BRAZIER[0], 0.85, BRAZIER[2] - 0.1, 0.8 * Math.sqrt(big), 0.95 * big, 1);
      burst(out, (t - EV.whoosh) / 0.4, BRAZIER[0], 1.6, BRAZIER[2] - 0.3, 2.6);
      break;
    }
  }
  return out;
};
