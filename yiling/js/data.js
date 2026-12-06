// 剧本数据、时间轴、部队状态重算
export const KX = 100, KZ = 116.24, LON0 = 110.85, LAT0 = 30.65;
export const MAPW = 330, MAPH = 1.6 * KZ, MARGIN = 26;
export const X = lon => (lon - LON0) * KX, Z = lat => -(lat - LAT0) * KZ;
export const SIDE = { shu: 0x3f9c8c, wu: 0x3f66b4, wei: 0xc9523c, mourn: 0xf8f5ee };
export const SIDECSS = { shu: '#35917f', wu: '#3f66b4', wei: '#c9523c' };
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export const S = { D: null, rivers: null, meta: null, P: {}, acts: [], beats: [], TOTAL: 0, tok: {}, fx: [], vgs: [], marks: [], jiang: [], camps: [], campT: 1e9, burnT: 1e9, driftT: [1e9, 1e9] };
const LEAD = 3.2;

// 名场面：act、起止节拍
const VG = [
  { id: 'sword', act: 'standoff', b0: 0, b1: 1, place: 'yiling' },
  { id: 'lure', act: 'standoff', b0: 4, b1: 5, place: 'xiaoting', cz: -1.2 },
  { id: 'torch', act: 'fire', b0: 1, b1: 2, place: 'zhuoxiang', cz: -1.0, cams: [[0, 0, 0, 1, 0], [1.0, 0.6, 0, 0.88, 12]] }, // cams：戏台分镜 [τ, dx, dz, 距离倍数, 朝向°]
  { id: 'hill', act: 'rout', b0: 1, b1: 3, place: 'maanshan', cz: -1.8, shake: [0.62], cams: [[0, 0, 0, 1, 0], [0.5, 0, 0, 0.9, -10], [1.4, 0, 0, 1, 0]] },
  { id: 'armor', act: 'rout', b0: 5, b1: 5, place: 'wu' },
  { id: 'entrust', act: 'baidi', b0: 1, b1: 2, place: 'baidi', cams: [[0, 0, 0, 1, 0], [0.6, 0, 0.6, 0.82, 0]] },
];
const MARKS = [['袭荆州', 'prologue', 1], ['关羽死', 'prologue', 4], ['称帝东征', 'march', 0], ['张飞死', 'march', 1], ['破李异', 'march', 3], ['进兵猇亭', 'advance', 2], ['连营', 'advance', 5],
  ['陆逊按剑', 'standoff', 0], ['平地诱敌', 'standoff', 4], ['火攻', 'fire', 2], ['马鞍山', 'rout', 0], ['入白帝', 'rout', 5], ['黄权降魏', 'after', 0], ['托孤', 'baidi', 1], ['刘备去世', 'baidi', 3]];

export async function load() {
  const [D, rivers, meta] = await Promise.all(['yiling.json', 'map/rivers.json', 'map/meta.json'].map(u => fetch(u).then(r => r.json())));
  S.D = D; S.rivers = rivers; S.meta = meta;
  S.jiang = rivers.rivers[0].pts.map(p => [X(p[0]), Z(p[1])]);
  const EX = MAPW / 2 + MARGIN * 0.42, SZ = MAPH / 2 + MARGIN * 0.42;
  for (const [id, p] of Object.entries(D.places)) {
    const q = { id, ...p, x: X(p.lon), z: Z(p.lat) };
    if (p.offmap === 'east') q.x = EX; if (p.offmap === 'west') q.x = -EX;
    if (p.offmap === 'south') q.z = SZ; if (p.offmap === 'north') q.z = -SZ;
    q.north = p.bank === 'n'; q.ev = [];
    S.P[id] = q;
  }
  // 时间轴
  let t = 0;
  for (const a of D.acts) {
    const act = { id: a.id, title: a.title, date: a.date, cause: a.cause, light: a.light || 'day', season: a.season || 'autumn', seg: a.seg, start: t, beats: [] };
    let bt = t + LEAD, map = 'wide';
    a.beats.forEach((b, i) => {
      const n = b.text.length, nx = a.beats[i + 1];
      let d = Math.max(3 + 0.19 * n, b.hold || 0);
      // 同一支部队在一拍里连走几段时首尾相接，节拍要等最后一段走完
      const busy = {};
      for (const m of b.moves || []) if (m.to) { const e = Math.max(m.delay || 0, busy[m.id] || 0) + (m.fast ? 4 : m.slow ? 9 : 6); busy[m.id] = e; d = Math.max(d, e + 1.5); }
      if (!nx) d += 1.5;
      if (b.map) map = b.map;
      const beat = { act, i, t0: bt, t1: bt + d, d, light: b.light || act.light, season: b.season || act.season, calm: !!b.calm, wind: b.wind || 0, text: b.text, quote: b.quote, src: D.sources[b.src] || '', map, raw: b, gi: S.beats.length };
      act.beats.push(beat); S.beats.push(beat); bt += d;
    });
    act.end = bt; t = bt; S.acts.push(act);
  }
  S.TOTAL = t;
  const beatOf = (aid, i) => S.acts.find(a => a.id === aid).beats[i];
  S.vgs = VG.map(v => { const b0 = beatOf(v.act, v.b0), b1 = beatOf(v.act, v.b1); return { ...v, t0: b0.t0, t1: b1.t1, beats: S.acts.find(a => a.id === v.act).beats.slice(v.b0, v.b1 + 1), P: S.P[v.place] }; });
  for (const v of S.vgs) for (const b of v.beats) b.vg = v;
  // shake：冲击的一下（刺倒、撞船、楼塌），镜头抖一抖
  S.shakes = []; for (const v of S.vgs) for (const tau of v.shake || []) { const b = v.beats[Math.min(v.beats.length - 1, Math.floor(tau))]; S.shakes.push(b.t0 + (tau - Math.floor(tau)) * b.d); }
  S.marks = MARKS.map(([name, a, i]) => ({ name, t: beatOf(a, i).t0 }));
  buildTokens(); buildFx(); buildCamps();
}

// ───── 沿江的路：水军走江心，陆军贴着南岸或北岸走 ─────
function nearestJ(x, z) { let bi = 0, bd = 1e9; S.jiang.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < bd) { bd = d; bi = i; } }); return bi; }
export function jiangSide(i, off) { // 江上第 i 点向南岸(off>0)或北岸(off<0)偏出
  const J = S.jiang, a = J[Math.max(0, i - 3)], b = J[Math.min(J.length - 1, i + 3)]; let nx = -(b[1] - a[1]), nz = b[0] - a[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
  if (nz < 0) { nx = -nx; nz = -nz; }
  return [J[i][0] + nx * off, J[i][1] + nz * off];
}
function alongJiang(c, ex, ez, off) {
  const i0 = nearestJ(c.x, c.z), i1 = nearestJ(ex, ez), st = i1 >= i0 ? 1 : -1, n = Math.abs(i1 - i0), pts = [[c.x, c.z]];
  for (let k = 2; k < n - 1; k += 2) { const u = k / n, w = Math.min(1, u * 5, (1 - u) * 5), q = jiangSide(i0 + st * k, off); pts.push([lerp(lerp(c.x, ex, u), q[0], w), lerp(lerp(c.z, ez, u), q[1], w)]); }
  pts.push([ex, ez]);
  // 平滑两遍
  for (let it = 0; it < 2; it++) for (let i = 1; i < pts.length - 1; i++) { pts[i][0] = (pts[i - 1][0] + 2 * pts[i][0] + pts[i + 1][0]) / 4; pts[i][1] = (pts[i - 1][1] + 2 * pts[i][1] + pts[i + 1][1]) / 4; }
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, cum, len: cum[cum.length - 1] };
}
export function pathAt(pa, u, out) {
  const s = u * pa.len, c = pa.cum; let i = 1; while (i < c.length - 1 && c[i] < s) i++;
  const a = pa.pts[i - 1], b = pa.pts[i], f = clamp((s - c[i - 1]) / Math.max(1e-6, c[i] - c[i - 1]), 0, 1);
  out.x = lerp(a[0], b[0], f); out.z = lerp(a[1], b[1], f); out.dx = b[0] - a[0]; out.dz = b[1] - a[1]; return out;
}

function buildTokens() {
  const D = S.D;
  let k = 0;
  for (const [id, tk] of Object.entries(D.tokens)) {
    const o = { id, ...tk, idx: k++, ev: [], pos0: null };
    if (tk.start) o.pos0 = { x: S.P[tk.start].x, z: S.P[tk.start].z, place: tk.start };
    S.tok[id] = o;
  }
  const cur = {}, last = {};
  for (const o of Object.values(S.tok)) { cur[o.id] = o.pos0 ? { ...o.pos0 } : null; last[o.id] = -1e9; }
  for (const b of S.beats) for (const m of b.raw.moves || []) {
    if (m.place) { S.P[m.place].ev.push({ t: b.t0 + (m.delay || 0), side: m.side }); continue; }
    const o = S.tok[m.id]; if (!o) { console.error('无此部队', m.id); continue; }
    let T = b.t0 + (m.delay || 0);
    if (m.at) { const p = S.P[m.at]; T = Math.max(T, last[m.id]); o.ev.push({ k: 'at', t: T, x: p.x, z: p.z, place: m.at, then: m.tag || null }); cur[m.id] = { x: p.x, z: p.z, place: m.at }; last[m.id] = T; }
    else if (m.to) {
      const p = S.P[m.to], c = cur[m.id]; T = Math.max(T, last[m.id]);
      const dur = m.fast ? 4 : m.slow ? 9 : 6, st = m.stop || 1;
      const ex = m.off ? p.x + m.off[0] : lerp(c.x, p.x, st), ez = m.off ? p.z + m.off[1] : lerp(c.z, p.z, st); // off：停在目的地旁边指定的一侧（合围时各占一面）
      const dx = ex - c.x, dz = ez - c.z, sg = hash(b.gi * 7 + o.idx) > 0.5 ? 1 : -1, bow = m.bow !== undefined ? m.bow : Math.hypot(dx, dz) > 30 ? 0.1 * sg : 0;
      const e = { k: 'to', t: T, t1: T + dur, x0: c.x, z0: c.z, x: ex, z: ez, cx: (c.x + ex) / 2 - dz * bow, cz: (c.z + ez) / 2 + dx * bow, len: Math.hypot(dx, dz), place: m.to, from: c.place, near: st < 1, loose: !!m.off, night: !!m.night, tag: m.tag || null, then: m.then, hold: b.t1, fast: !!m.fast, cross: !!m.cross, rout: !!m.rout };
      if (m.river || m.bank) { e.path = alongJiang(c, ex, ez, m.river ? 0 : m.bank === 's' ? 4.2 : -4.2); e.len = e.path.len; }
      o.ev.push(e); (b.mvs ||= []).push({ o, e });
      cur[m.id] = { x: ex, z: ez, place: m.to }; last[m.id] = T + dur;
    }
    else if (m.tag !== undefined && !m.to && !m.at) o.ev.push({ k: 'tag', t: T, text: m.tag || null });
    else if (m.gone) { T = Math.max(T, last[m.id]); o.ev.push({ k: 'gone', t: T }); }
    else if (m.side) o.ev.push({ k: 'side', t: T, side: m.side });
    else if (m.name) o.ev.push({ k: 'name', t: T, name: m.name, lead: m.lead });
    else if (m.boat !== undefined) o.ev.push({ k: 'boat', t: T, boat: m.boat });
    else if (m.size !== undefined) o.ev.push({ k: 'size', t: T, size: m.size, note: m.note });
  }
  for (const o of Object.values(S.tok)) o.ev.sort((a, b) => a.t - b.t);
}
export function placeSide(p, t) { let s = p.side; for (const e of p.ev) if (e.t <= t) s = e.side; return s; }

// 任意时刻的部队状态（纯函数）
const _pa = { x: 0, z: 0, dx: 0, dz: 0 };
export function tokenAt(o, t) {
  const s = { id: o.id, vis: 0, x: 0, z: 0, moving: false, side: o.side, size: o.size, note: o.note, name: o.name, lead: 0, boat: o.boat, place: null, near: false, loose: false, mv: null, u: 0, dx: 0, dz: 0, act: null, status: null };
  if (o.pos0) { s.vis = 1; s.x = o.pos0.x; s.z = o.pos0.z; s.place = o.pos0.place; }
  for (const e of o.ev) {
    if (e.t > t) break;
    if (e.k === 'at') { s.vis = sst(0, 0.6, t - e.t); s.x = e.x; s.z = e.z; s.place = e.place; s.near = false; s.loose = false; s.moving = false; s.mv = null; s.act = null; s.status = e.then; }
    else if (e.k === 'gone') { s.vis = Math.min(s.vis, 1 - sst(0, 0.8, t - e.t)); }
    else if (e.k === 'side') s.side = e.side;
    else if (e.k === 'tag') s.status = e.text;
    else if (e.k === 'name') { s.name = e.name; s.lead = e.lead || 0; }
    else if (e.k === 'boat') s.boat = e.boat;
    else if (e.k === 'size') { s.size = e.size; if (e.note !== undefined) s.note = e.note; }
    else {
      const u0 = clamp((t - e.t) / (e.t1 - e.t), 0, 1), u = u0 * u0 * (3 - 2 * u0), a = 1 - u;
      if (e.path) { pathAt(e.path, u, _pa); s.x = _pa.x; s.z = _pa.z; s.dx = _pa.dx; s.dz = _pa.dz; }
      else {
        s.x = a * a * e.x0 + 2 * a * u * e.cx + u * u * e.x; s.z = a * a * e.z0 + 2 * a * u * e.cz + u * u * e.z;
        s.dx = 2 * a * (e.cx - e.x0) + 2 * u * (e.x - e.cx); s.dz = 2 * a * (e.cz - e.z0) + 2 * u * (e.z - e.cz);
      }
      s.moving = u0 < 1; s.mv = e; s.u = u; s.place = e.place; s.near = e.near; s.loose = e.loose; s.since = t - e.t1;
      // 行军时牌子上写“去做什么”，到了以后写“在做什么”
      s.act = t < Math.max(e.hold, e.t1 + 2) ? e.tag : null; s.status = u0 >= 1 ? (e.then === undefined ? null : e.then) : null;
    }
  }
  return s;
}
// 行军路线上的一点（画箭头用）
export function movePoint(e, v, out) {
  if (e.path) return pathAt(e.path, v, out);
  const q = 1 - v; out.x = q * q * e.x0 + 2 * q * v * e.cx + v * v * e.x; out.z = q * q * e.z0 + 2 * q * v * e.cz + v * v * e.z; return out;
}

function buildFx() {
  for (const b of S.beats) for (const f of b.raw.fx || []) {
    const t0 = b.t0 + (f.delay || 0);
    if (f.type === 'camps') { S.campT = t0; continue; }
    if (f.type === 'burn') { S.burnT = t0; continue; }
    if (f.type === 'drift') { S.driftT = [t0, b.t1]; continue; }
    const p = S.P[f.at];
    S.fx.push({ type: f.type, big: !!f.big, x: p.x, z: p.z, place: f.at, t0, t1: f.dur ? t0 + f.dur : b.act.end });
  }
}
// 连营：从巫峡到猇亭，沿江南岸一座接一座。先自西向东立起，火攻时自东向西烧过去
function buildCamps() {
  const J = S.jiang, i0 = nearestJ(S.P.wu.x + 8, S.P.wu.z), i1 = nearestJ(S.P.xiaoting.x, S.P.xiaoting.z + 3), N = 44;
  for (let k = 0; k < N; k++) {
    const u = k / (N - 1), i = Math.round(lerp(i0, i1, u)), off = 4.4 + (k % 2) * 3.0 + hash(k) * 1.2, [x, z] = jiangSide(i, off);
    S.camps.push({ x, z, u, up: S.campT + u * 7.5, burn: S.burnT + (1 - u) * 15 + hash(k + 0.5) * 1.2, k });
  }
  for (const p of [S.P.yilingdao]) for (let k = 0; k < 3; k++) S.camps.push({ x: p.x - 5 + k * 5, z: p.z - 3.5 - (k % 2) * 2, u: 0.8, up: S.campT + 6 + k * 0.4, burn: 1e9, north: 1, gone: S.burnT + 30, k: 50 + k });
}
export function beatAt(t) {
  let r = S.beats[0];
  for (const b of S.beats) { if (b.t0 <= t) r = b; else break; }
  return r;
}
export function actAt(t) { let r = S.acts[0]; for (const a of S.acts) if (a.start <= t) r = a; return r; }
export function vgAt(t) { for (const v of S.vgs) if (t >= v.t0 && t < v.t1) return v; return null; }

// 当前节拍“在讲”的地名和部队：字幕里提到的、这一拍有行动的；全景时只突出这些，其余淡出
export const isMajor = p => !!p.major;
const _focus = new Map();
export function focusAt(t) {
  const b = beatAt(t); if (_focus.has(b)) return _focus.get(b);
  const txt = b.text || '', places = new Set(), toks = new Set();
  for (const p of Object.values(S.P)) if ([p.name, ...(p.alias || [])].some(n => txt.includes(n))) places.add(p.id);
  for (const m of (b.raw.moves || [])) { if (m.place) continue; toks.add(m.id); if (m.to) places.add(m.to); if (m.at) places.add(m.at); }
  for (const o of Object.values(S.tok)) for (const nm of (o.name || '').split(/[　 ]/)) if (nm.length >= 2 && txt.includes(nm)) toks.add(o.id);
  const r = { places, toks }; _focus.set(b, r); return r;
}
