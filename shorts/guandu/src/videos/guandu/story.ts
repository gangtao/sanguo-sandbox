// Timeline of the Guandu short (官渡之战, 200 AD), built on the bridge-short template of the cartoon-3d-short skill.
// Shots are timed to the narration lines (LINES). Until a recorded voice exists the line times come from a speaking-rate
// model; with a real voice, put the measured line starts (seconds) into VOICE_STARTS and everything follows.
// Camera grammar is the template's: cuts on big jumps, smootherstep glides, every hold creeps, 7-frame impact kicks.
export const FPS = 30;
export const D0 = 0; // ground height (m)
export type V3 = [number, number, number];

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;

// ---------------- narration ----------------
// Facts (三国志·武帝纪 / 袁绍传): 建安五年; 曹操"兵不满万", 袁绍"精卒十万"; 绍起土山射营中, 操为发石车击绍楼皆破;
// 绍为地道, 操于内作长堑; 相持连月粮少; 许攸来奔, 说操击淳于琼; 乌巢去绍军四十里; 操自将步骑五千人夜往, 用袁军旗帜;
// 张郃高览降, 绍众大溃, 绍及谭弃军走渡河; 操收绍书中得许下及军中人书, 皆焚之.
export const SCRIPT = [
  "曹操不到一万人，一把火，打垮了袁绍十万大军。",
  "公元二百年，官渡。袁绍带着十万精兵南下，天下没人比他强。",
  "对面的曹操，兵不满万，粮食也快吃光了。",
  "袁绍堆起土山，居高临下往曹营射箭。",
  "曹操就造投石车，把箭楼一座座砸烂。",
  "袁绍又挖地道，曹操就挖条深沟等着他。",
  "耗了两个多月，曹操快撑不住了。",
  "这时，袁绍的谋士许攸跑来投奔，还带来一个秘密。",
  "袁军的粮食，全堆在四十里外的乌巢。",
  "曹操亲自带五千人，打着袁军的旗号连夜摸过去，一把火烧了个精光。",
  "好消息是，袁绍还有十万大军。",
  "坏消息是，袁绍还有十万大军。",
  "你看，十万人就是十万张嘴，一顿不吃，刀都举不动。",
  "粮一烧光，大将张郃、高览掉头就投降，十万人一哄而散。",
  "袁绍丢下大军，带着儿子逃过了黄河。",
  "战后，曹操搜出一堆信，全是自己人偷偷写给袁绍的。",
  "他一封没看，又点了一把火。",
];
/** measured line starts (s) from the recorded voice, plus the end of the last line; empty = use the rate model */
export const VOICE_STARTS: number[] = [];
const CPS = 5.2, COMMA = 0.15, STOP = 0.3;
const lineDur = (s: string) => {
  const n = s.replace(/[，。、！？：]/g, "").length, c = (s.match(/[，、：]/g) ?? []).length;
  return n / CPS + c * COMMA + STOP;
};
/** LINE[i] = start (s) of line i+1; LINE[SCRIPT.length] = end of the narration */
export const LINE: number[] = VOICE_STARTS.length === SCRIPT.length + 1 ? VOICE_STARTS : (() => {
  const out = [0.1];
  for (const s of SCRIPT) out.push(out[out.length - 1] + lineDur(s));
  return out;
})();
const LF = (n: number, k = 0) => Math.round((LINE[n - 1] + (LINE[n] - LINE[n - 1]) * k) * FPS); // frame at fraction k of line n
/** seconds at fraction k of line n (story events for cast / world / sound) */
export const LT = (n: number, k = 0) => LINE[n - 1] + (LINE[n] - LINE[n - 1]) * k;
export const TOTAL = Math.round((LINE[SCRIPT.length] + 0.9) * FPS);

// ---------------- places ----------------
export const CAO: V3 = [0, 0, -36];      // where Cao Cao stands in his camp
export const GATE_Z = -22;               // Cao palisade
export const TRENCH: [number, number] = [-17, -14]; // z range of Cao's long trench
export const MOUND: V3 = [-10, 0, 14];   // Yuan's earth mound, archer tower on top
export const MOUND_H = 3, TOWER_H = 4.2;
export const TREB: V3 = [14, 0, -30];    // Cao's stone thrower
export const YUAN: V3 = [0, 0, 33];      // where Yuan Shao stands in front of his camp
export const WU: V3 = [300, 0, 0];       // Wuchao grain depot (silos at z 12..40)
export const RIVER: V3 = [-300, 0, 0];   // Yellow River bank (water from z = 26)
export const TENT: V3 = [0, 0, -44.5];   // Cao's tent: chest of letters + brazier
export const BRAZIER: V3 = [1.7, 0, -44.2];
export const CHEST: V3 = [-1.6, 0, -44.4];

// ---------------- story events (seconds) ----------------
export const EV = {
  arrows: LT(4, 0.55),      // "射箭"
  throwAt: LT(5, 0.3),      // arm swings
  hitAt: LT(5, 0.72),       // boulder hits the tower ("砸烂")
  pop: LT(6, 0.62),         // digger pops out in the trench
  xuIn: LT(8, 0.1), xuStop: LT(8, 0.6), secret: LT(8, 0.78),
  march0: LT(10, 0),        // raid column on screen
  fire: LT(10, 0.72),       // "一把火"
  hungry: LT(12, 0.35),
  drop: LT(13, 0.75),       // "刀都举不动"
  rout: LT(14, 0.66),       // "一哄而散"
  toss: LT(17, 0.45),       // letters into the brazier
  whoosh: LT(17, 0.62),
};
/** Wuchao fire size 0..1 for shot `id` at time t */
export const fireK = (id: number, t: number) => (id === 1 ? 1 : id === 10 ? smooth((t - EV.fire) / 0.9) : 0);
/** march of the raid column: z of the front row (toward +z) */
export const raidFront = (t: number) => Math.min(2, 2 - 1.6 * (EV.fire - t));
/** grain silos of the depot: [x, z] */
export const SILOS: [number, number][] = [];
for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) SILOS.push([300 - 9.75 + c * 6.5 + (r % 2) * 2.2, 13 + r * 8]);
export const marchPhase = (t: number) => ((t % 1) + 1) % 1;
/** tower: 0 standing .. 1 smashed */
export const towerK = (t: number) => clamp01((t - EV.hitAt) / 0.5);
/** boulder flight: 0 at release .. 1 at the tower */
export const rockU = (t: number) => clamp01((t - EV.throwAt - 0.12) / (EV.hitAt - EV.throwAt - 0.12));
export const TOWER_TOP: V3 = [MOUND[0], MOUND_H + TOWER_H, MOUND[2]];
export const rockPos = (u: number): V3 => {
  const a: V3 = [TREB[0] - 1.2, 6.5, TREB[2] + 2], b = TOWER_TOP;
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - 0.6 - a[1]) * u + 9 * u * (1 - u), a[2] + (b[2] - a[2]) * u];
};

// ---------------- shots ----------------
export type Light = "day" | "golden";
export type ShotDef = { id: number; a: number; b: number; light: Light; sunAz?: number; sunEl?: number };
const cuts = [0, LF(2), LF(3), LF(4), LF(5), LF(6), LF(7), LF(8), LF(9), LF(10), LF(11), LF(12), LF(13), LF(14), LF(15), LF(16), TOTAL];
const LIGHT: Light[] = ["golden", "day", "day", "day", "day", "day", "golden", "golden", "golden", "golden", "day", "day", "day", "day", "golden", "day"];
export const SHOTS: ShotDef[] = LIGHT.map((light, i) => ({ id: i + 1, a: cuts[i], b: cuts[i + 1], light }));
SHOTS[0].sunAz = 150; SHOTS[0].sunEl = 14;   // hook: fire-lit faces, sun behind the lens
SHOTS[9].sunAz = 150; SHOTS[9].sunEl = 12;   // raid at first light
SHOTS[6].sunAz = 40; SHOTS[7].sunAz = 60; SHOTS[7].sunEl = 12;
SHOTS[8].sunAz = 20; SHOTS[14].sunAz = 25; SHOTS[14].sunEl = 9;
/** crossfades (frames) at place/time changes; a white 4-frame flash after the hook */
export const XFADE: Record<number, number> = { 7: 8, 9: 8, 11: 8, 15: 8, 16: 8 };
export const FLASH_AT = SHOTS[1].a;
const A = (id: number, k = 0) => Math.round(SHOTS[id - 1].a + (SHOTS[id - 1].b - SHOTS[id - 1].a) * k);
const F = (t: number) => Math.round(t * FPS);

export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
/** layers to draw at frame f: base shot, plus the next shot fading in during a crossfade */
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
/** reference camera ease: symmetric smootherstep */
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
/** push-in factor since f0: the subject grows ~rate per frame; `punch` raises it (8 f soft edges) for the first n frames */
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
/** dolly push: camera slides toward the look point by factor k */
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
/** zoom push (camera stays put): tan(fov/2) shrinks by k */
const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });

const [WX] = WU, [RX] = RIVER;
// 1 hook (Wuchao on fire): wide on the torch line -> MS of Cao Cao
const S1a = (f: number) => dolly([WX + 5.5, 2.0, -10], [WX, 2.6, 12], pushK(f, 0, 0.0025), { fov: 46 });
const S1b = (f: number) => dolly([WX + 0.9, 1.55, -3.6], [WX, 1.7, 2], pushK(f, A(1, 0.45), 0.0022), { fov: 38, roll: -0.04 });
// 2 setting: aerial over Yuan's camp -> MS of Yuan Shao in front of his ranks
const S2a = (f: number) => zoom([17, 13.5, 9], [0, 2, 52], 46, pushK(f, A(2), 0.002));
const S2b = (f: number) => dolly([1.6, 1.75, YUAN[2] - 6.2], [0, 1.7, YUAN[2]], pushK(f, A(2, 0.42), 0.0018, 0.005, 35), { fov: 40 });
// 3 Cao's camp: the handful of men -> the empty bowl
const S3a = (f: number) => dolly([3.6, 2.3, -26.5], [0, 1.35, -36], pushK(f, A(3), 0.0025), { fov: 42 });
const S3b = (f: number) => dolly([-1.4, 1.35, -32.6], [-1.9, 1.2, -35.2], pushK(f, A(3, 0.55), 0.002), { fov: 36, roll: 0.04 });
// 4 the mound: low from the Cao side up at the archers -> Cao men ducking
const S4a = (f: number) => dolly([-3.5, 1.3, -9], [MOUND[0], 5.6, MOUND[2]], pushK(f, A(4), 0.0022), { fov: 44, roll: -0.03 });
const S4b = (f: number) => dolly([1.8, 1.5, -26.6], [-0.6, 1.1, -31.5], pushK(f, F(EV.arrows), 0.0025), { fov: 40, roll: 0.04 });
// 5 the stone thrower -> the tower
const S5a = (f: number) => dolly([21, 1.9, -37.5], [13.4, 3.4, -29], pushK(f, A(5), 0.0025), { fov: 44 });
const S5b = (f: number) => dolly([-0.5, 2.0, -5], [MOUND[0], 5.6, MOUND[2]], pushK(f, F(EV.hitAt) - 9, 0.002), { fov: 42, roll: 0.035 });
// 6 tunnel vs trench: from the Yuan side down into the trench
const S6a = (f: number) => dolly([3.4, 3.6, -9.6], [0, 0.3, -16.6], pushK(f, A(6), 0.002), { fov: 42 });
const S6b = (f: number) => dolly([1.5, 2.3, -10.6], [0.3, 0.25, -16.2], pushK(f, F(EV.pop) - 4, 0.002, 0.005, 30), { fov: 42, roll: -0.04 });
// 7 months later, golden: Cao Cao worn out
const S7a = (f: number) => dolly([-2.6, 1.5, -29.8], [0, 1.45, -36], pushK(f, A(7), 0.0028), { fov: 38 });
// 8 Xu You walks in -> two-shot closer on the whisper
const S8a = (f: number) => dolly([0.3, 1.6, -27.4], [0.3, 1.45, -36], pushK(f, A(8), 0.002), { fov: 44 });
const S8b = (f: number) => dolly([0.05, 1.6, -30.4], [0.05, 1.55, -36], pushK(f, F(EV.secret) - 6, 0.0018, 0.005, 30), { fov: 36, roll: 0.035 });
// 9 Wuchao, the depot (establishing)
const S9a = (f: number) => zoom([WX + 15, 9.5, -24], [WX, 2.2, 24], 42, pushK(f, A(9), 0.0022));
// 10 the raid: ahead of the column -> the depot goes up -> the guard wakes
const S10a = (f: number) => { const z = raidFront(T(f)); return dolly([WX + 2.6, 1.6, z + 6.5], [WX, 1.55, z - 0.5], pushK(f, A(10), 0.002), { fov: 42, roll: -0.03 }); };
const S10b = (f: number) => dolly([WX - 8, 2.8, -12], [WX, 3.6, 20], pushK(f, F(EV.fire) - 5, 0.002, 0.006, 30), { fov: 46, roll: 0.04 });
// 11 good news: smug Yuan Shao      12 bad news: the same army, hungry
const S11a = (f: number) => dolly([0.7, 1.75, YUAN[2] - 4.6], [0, 1.72, YUAN[2]], pushK(f, A(11), 0.0028), { fov: 38 });
const S12a = (f: number) => dolly([5.2, 4.6, YUAN[2] - 8.5], [0, 1.2, YUAN[2] + 7], pushK(f, A(12), 0.0025), { fov: 44, roll: -0.035 });
// 13 explanation: a row of empty bowls -> the spear that will not go up
const S13a = (f: number) => dolly([1.8, 1.5, YUAN[2] + 2.2], [0.2, 1.35, YUAN[2] + 6], pushK(f, A(13), 0.0025), { fov: 40 });
const S13b = (f: number) => dolly([-2.5, 1.35, YUAN[2] + 1.2], [-1.9, 1.1, YUAN[2] + 6], pushK(f, F(EV.drop) - 8, 0.002, 0.005, 30), { fov: 40, roll: 0.04 });
// 14 the generals walk over with their hands up -> the camp scatters
const S14a = (f: number) => dolly([2.4, 1.9, -21.2], [0.2, 1.4, -12.4], pushK(f, A(14), 0.0022), { fov: 36 });
const S14b = (f: number) => zoom([15, 8, YUAN[2] - 9], [0, 1.2, YUAN[2] + 16], 46, pushK(f, F(EV.rout) - 4, 0.002, 0.005, 30), { roll: -0.04 });
// 15 the run to the river: tracking beside them -> wide toward the water
const runZ = (t: number) => 2 + 3.4 * (t - LT(15));
export const boatZ = (t: number) => 30 + 1.3 * (t - LT(15, 0.55));
const S15a = (f: number) => { const z = runZ(T(f)); return dolly([RX + 1.3, 1.5, z + 6.2], [RX, 1.45, z], pushK(f, A(15), 0.0015), { fov: 40, roll: 0.04 }); };
const S15b = (f: number) => zoom([RX + 3, 2.4, 19], [RX, 0.7, 33], 42, pushK(f, A(15, 0.55), 0.002), { roll: 0.035 });
export const fleeZ = runZ;
// 16 the letters: Cao Cao at the chest -> the brazier -> crane out
const S16a = (f: number) => dolly([0.9, 1.6, -38.6], [-0.4, 1.3, TENT[2]], pushK(f, A(16), 0.0022), { fov: 40 });
const S16b = (f: number) => dolly([-0.5, 1.55, -40.0], [0.55, 1.4, TENT[2]], pushK(f, LF(17) - 9, 0.002, 0.004, 30), { fov: 44, roll: -0.035 });
const S16c = (f: number): Shot => {
  const f0 = F(EV.whoosh) + 14, a = S16b(f0), s = glide((f - f0) / (TOTAL - f0));
  return { pos: [a.pos[0] + 4 * s, a.pos[1] + 5.5 * s, a.pos[2] + 9 * s], look: [a.look[0], a.look[1] + 0.6 * s, a.look[2]], fov: 38 + 6 * s, roll: -0.035 * (1 - s) };
};

const CAMS: Record<number, Key[]> = {
  1: [{ f: 0, s: S1a }, { f: A(1, 0.45), dur: 30, s: S1b }],
  2: [{ f: A(2), s: S2a }, { f: A(2, 0.42), cut: true, s: S2b }],
  3: [{ f: A(3), s: S3a }, { f: A(3, 0.55), cut: true, s: S3b }],
  4: [{ f: A(4), s: S4a }, { f: F(EV.arrows) + 8, cut: true, s: S4b }],
  5: [{ f: A(5), s: S5a }, { f: F(EV.hitAt) - 9, cut: true, s: S5b }],
  6: [{ f: A(6), s: S6a }, { f: F(EV.pop) - 4, dur: 22, s: S6b }],
  7: [{ f: A(7), s: S7a }],
  8: [{ f: A(8), s: S8a }, { f: F(EV.secret) - 6, dur: 24, s: S8b }],
  9: [{ f: A(9), s: S9a }],
  10: [{ f: A(10), s: S10a }, { f: F(EV.fire) - 5, cut: true, s: S10b }],
  11: [{ f: A(11), s: S11a }],
  12: [{ f: A(12), s: S12a }],
  13: [{ f: A(13), s: S13a }, { f: F(EV.drop) - 8, cut: true, s: S13b }],
  14: [{ f: A(14), s: S14a }, { f: F(EV.rout) - 4, cut: true, s: S14b }],
  15: [{ f: A(15), s: S15a }, { f: A(15, 0.55), cut: true, s: S15b }],
  16: [{ f: A(16), s: S16a }, { f: LF(17) - 9, dur: 26, s: S16b }, { f: F(EV.whoosh) + 14, cut: true, s: S16c }],
};

// impact kicks: the image offset flips sign every frame, decays to 0 in 7 f
const KICKS: [number, number][] = [[EV.hitAt, 1.4], [EV.pop, 0.6], [EV.fire, 1.5], [EV.drop + 0.35, 0.6], [EV.whoosh, 0.8]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(T(f));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};

// ---------------- lens: depth of field ----------------
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
  { f: 0, cInf: 8 },
  { f: A(1, 0.45), dur: 30, cInf: 14, focus: () => [WX, 1.7, 2] },
  { f: A(2), cInf: 0 },
  { f: A(2, 0.42), cInf: 12, focus: () => [0, 1.7, YUAN[2]] },
  { f: A(3), cInf: 6 },
  { f: A(3, 0.55), cInf: 13 },
  { f: A(4), cInf: 0 },
  { f: F(EV.arrows) + 8, cInf: 10 },
  { f: A(5), cInf: 0 },
  { f: A(6), cInf: 0 },
  { f: F(EV.pop) - 4, dur: 22, cInf: 10, focus: () => [0, -0.2, -15.4] },
  { f: A(7), cInf: 13, focus: () => [0, 1.6, -36] },
  { f: A(8), cInf: 8 },
  { f: F(EV.secret) - 6, dur: 24, cInf: 13 },
  { f: A(9), cInf: 0 },
  { f: A(10), cInf: 10, focus: (f) => [WX, 1.6, raidFront(T(f))] },
  { f: F(EV.fire) - 5, cInf: 0 },
  { f: A(11), cInf: 14, focus: () => [0, 1.7, YUAN[2]] },
  { f: A(12), cInf: 0 },
  { f: A(13), cInf: 12 },
  { f: A(14), cInf: 8 },
  { f: F(EV.rout) - 4, cInf: 0 },
  { f: A(15), cInf: 10 },
  { f: A(15, 0.55), cInf: 0 },
  { f: A(16), cInf: 10, focus: () => [0, 1.5, TENT[2]] },
  { f: F(EV.whoosh) + 14, cInf: 0 },
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];
