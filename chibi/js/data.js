// 剧本数据、时间轴、部队状态重算
export const KX = 72, KZ = 83.7, LON0 = 113.575, LAT0 = 30.75;
export const MAPW = 5.05 * KX, MAPH = 3.2 * KZ, MARGIN = 26;
export const X = lon => (lon - LON0) * KX, Z = lat => -(lat - LAT0) * KZ;
export const SIDE = { cao: 0xc9523c, sun: 0x3d67ad, liu: 0x3f9c8c, jing: 0x9a8a6c };
export const SIDECSS = { cao: '#c9523c', sun: '#3d67ad', liu: '#2f8f7e', jing: '#8f7f62' };
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export const S = { D: null, rivers: null, meta: null, P: {}, R: {}, acts: [], beats: [], TOTAL: 0, tok: {}, fx: [], vgs: [], marks: [] };
export let MAJOR = new Set();
const LEAD = 3.2;
const LIGHT = { overcast: 'day', day: 'day', harsh: 'sunny', sunny: 'sunny', dusk: 'dusk', dark: 'night', night: 'night', dawn: 'dawn' };

export async function load() {
  const [D, rivers, meta] = await Promise.all(['chibi.json', 'map/rivers.json', 'map/meta.json'].map(u => fetch(u).then(r => r.json())));
  S.D = D; S.rivers = rivers; S.meta = meta; MAJOR = new Set(D.major);
  for (const r of rivers.rivers) S.R[r.id] = r.pts.map(p => [X(p[0]), Z(p[1])]);
  const EX = MAPW / 2 + MARGIN * 0.42, SZ = MAPH / 2 + MARGIN * 0.42;
  for (const [id, p] of Object.entries(D.places)) {
    if (id[0] === '_') continue;
    const q = { id, ...p, x: X(p.lon), z: Z(p.lat) };
    if (p.offmap === 'east') { q.x = EX; q.z = clamp(q.z, -MAPH / 2 + 20, MAPH / 2 - 20); }
    if (p.offmap === 'south') q.z = SZ;
    if (p.offmap === 'north') q.z = -SZ;
    S.P[id] = q;
  }
  // 时间轴
  let t = 0;
  for (const a of D.acts) {
    const act = { id: a.id, title: a.title, date: a.date.replace(/（\d+）/g, ''), cause: a.cause, light: LIGHT[a.light] || 'day', season: a.season || 'autumn', seg: a.seg, start: t, beats: [] };
    let bt = t + LEAD, map = 'wide';
    a.beats.forEach((b, i) => {
      const n = b.text.length;
      let d = Math.max(3 + 0.19 * n, b.hold || 0);
      // 同一支部队在一拍里连走几段时首尾相接，节拍要等最后一段走完
      const busy = {};
      for (const m of b.moves || []) if (m.to) { const e = Math.max(m.delay || 0, busy[m.id] || 0) + (m.fast ? 4 : m.slow ? 9 : 6); busy[m.id] = e; d = Math.max(d, e + 1.5); }
      for (const m of b.moves || []) if (!m.to && m.delay) d = Math.max(d, m.delay + 1.2);
      for (const f of b.fx || []) if (f.dur) d = Math.max(d, (f.delay || 0) + f.dur);
      if (i === a.beats.length - 1) d += 1.5;
      if (b.map) map = b.map;
      const beat = { act, i, t0: bt, t1: bt + d, d, light: LIGHT[b.light] || act.light, season: b.season || act.season, calm: !!b.calm, wind: b.wind || 0, text: b.text, quote: b.quote, src: D.sources[b.src] || '', map, raw: b, gi: S.beats.length };
      act.beats.push(beat); S.beats.push(beat); bt += d;
    });
    act.end = bt; t = bt; S.acts.push(act);
  }
  S.TOTAL = t;
  S.beatOf = (aid, i) => S.acts.find(a => a.id === aid).beats[i];
  S.vgs = D.stages.map(v => { const b0 = S.beatOf(v.act, v.b0), b1 = S.beatOf(v.act, v.b1); return { ...v, t0: b0.t0, t1: b1.t1, beats: S.acts.find(a => a.id === v.act).beats.slice(v.b0, v.b1 + 1), P: S.P[v.place] }; });
  for (const v of S.vgs) for (const b of v.beats) b.vg = v;
  // shake：冲击的一下（刺倒、撞船、楼塌），镜头抖一抖
  S.shakes = []; for (const v of S.vgs) for (const tau of v.shake || []) { const b = v.beats[Math.min(v.beats.length - 1, Math.floor(tau))]; S.shakes.push(b.t0 + (tau - Math.floor(tau)) * b.d); }
  S.marks = D.marks.map(([name, a, i]) => ({ name, t: S.beatOf(a, i).t0 }));
  buildTokens(); buildFx();
}

// ───── 行军路线：折线（陆路略带弧度，水路沿河道走） ─────
function nearestIdx(R, x, z) { let bi = 0, bd = 1e9; for (let i = 0; i < R.length; i++) { const d = (R[i][0] - x) ** 2 + (R[i][1] - z) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; }
function catmull(P, n = 10) {
  const out = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(i - 1, 0)], b = P[i], c = P[i + 1], d = P[Math.min(i + 2, P.length - 1)];
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0.5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (-a[0] + 3 * b[0] - 3 * c[0] + d[0]) * t3), 0.5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (-a[1] + 3 * b[1] - 3 * c[1] + d[1]) * t3)]); }
  }
  out.push(P[P.length - 1]); return out;
}
function makePath(c, p, m, seed) {
  let pts;
  if (m.river) {
    const R = S.R[m.river], i0 = nearestIdx(R, c.x, c.z), i1 = nearestIdx(R, p.x, p.z), mid = [];
    if (i0 <= i1) for (let i = i0; i <= i1; i++) mid.push(R[i]); else for (let i = i0; i >= i1; i--) mid.push(R[i]);
    // 河道本身弯多，抽稀后再顺一遍，船走得顺
    const thin = mid.filter((_, i) => i % 3 === 0 || i === mid.length - 1);
    pts = catmull([[c.x, c.z], ...thin, [p.x, p.z]], 4);
  } else if (m.via) pts = catmull([[c.x, c.z], ...m.via.map(id => [S.P[id].x, S.P[id].z]), [p.x, p.z]], 12);
  else {
    const dx = p.x - c.x, dz = p.z - c.z, len = Math.hypot(dx, dz), bow = len > 30 && !p.offmap && !c.off ? 0.1 * (hash(seed) > 0.5 ? 1 : -1) : 0;
    const cx = (c.x + p.x) / 2 - dz * bow, cz = (c.z + p.z) / 2 + dx * bow; pts = [];
    for (let i = 0; i <= 20; i++) { const u = i / 20, a = 1 - u; pts.push([a * a * c.x + 2 * a * u * cx + u * u * p.x, a * a * c.z + 2 * a * u * cz + u * u * p.z]); }
  }
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const st = m.stop || 1;
  if (st < 1) { const cut = L[L.length - 1] * st; let i = 1; while (i < L.length - 1 && L[i] < cut) i++; const k = (cut - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]); const q = [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)]; pts = pts.slice(0, i); pts.push(q); L.length = i; L.push(cut); }
  return { pts, L, len: L[L.length - 1] };
}
// 路线上按长度比例 v（0–1）取点和方向
export function pathAt(e, v, out) {
  const { pts, L } = e, s = clamp(v, 0, 1) * e.len; let i = e._i || 1;
  if (i >= L.length || L[i - 1] > s) i = 1;
  while (i < L.length - 1 && L[i] < s) i++;
  e._i = i;
  const k = (s - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]), a = pts[i - 1], b = pts[i];
  out.x = lerp(a[0], b[0], k); out.z = lerp(a[1], b[1], k); out.dx = b[0] - a[0]; out.dz = b[1] - a[1];
  return out;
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
    const o = S.tok[m.id]; if (!o) { console.warn('无此部队', m.id); continue; }
    let T = b.t0 + (m.delay || 0);
    if (m.at) { const p = S.P[m.at]; T = Math.max(T, last[m.id]); o.ev.push({ k: 'at', t: T, x: p.x, z: p.z, place: m.at, then: m.tag || null }); cur[m.id] = { x: p.x, z: p.z, place: m.at, off: !!p.offmap }; last[m.id] = T; }
    else if (m.to) {
      const p = S.P[m.to], c = cur[m.id]; T = Math.max(T, last[m.id]);
      if (m.boat !== undefined) o.ev.push({ k: 'boat', t: T, boat: m.boat });
      const dur = m.fast ? 4 : m.slow ? 9 : 6, path = makePath(c, p, m, b.gi * 7 + o.idx), end = path.pts[path.pts.length - 1];
      const e = { k: 'to', t: T, t1: T + dur, ...path, x: end[0], z: end[1], place: m.to, from: c.place, near: (m.stop || 1) < 1, night: !!m.night, tag: m.tag || null, then: m.then, hold: b.t1, fast: !!m.fast, rout: !!m.rout, river: m.river || null };
      o.ev.push(e); (b.mvs ||= []).push({ o, e });
      cur[m.id] = { x: end[0], z: end[1], place: m.to, off: !!p.offmap }; last[m.id] = T + dur;
    }
    else if (m.tag !== undefined && !m.to && !m.at) o.ev.push({ k: 'tag', t: T, text: m.tag || null });
    else if (m.gone) { T = Math.max(T, last[m.id]); o.ev.push({ k: 'gone', t: T }); }
    else if (m.side) o.ev.push({ k: 'side', t: T, side: m.side });
    else if (m.size !== undefined) o.ev.push({ k: 'size', t: T, size: m.size, note: m.note });
    else if (m.boat !== undefined) o.ev.push({ k: 'boat', t: T, boat: m.boat });
  }
  for (const o of Object.values(S.tok)) o.ev.sort((a, b) => a.t - b.t);
}

// 任意时刻的部队状态（纯函数）
const _q = { x: 0, z: 0, dx: 0, dz: 0 };
export function tokenAt(o, t) {
  const s = { id: o.id, vis: 0, x: 0, z: 0, moving: false, side: o.side, size: o.size, note: o.note, place: null, near: false, mv: null, u: 0, dx: 0, dz: 0, act: null, status: null, boat: o.boat || false };
  if (o.pos0) { s.vis = 1; s.x = o.pos0.x; s.z = o.pos0.z; s.place = o.pos0.place; }
  for (const e of o.ev) {
    if (e.t > t) break;
    if (e.k === 'at') { s.vis = sst(0, 0.6, t - e.t); s.x = e.x; s.z = e.z; s.place = e.place; s.near = false; s.moving = false; s.mv = null; s.act = null; s.status = e.then; }
    else if (e.k === 'gone') { s.vis = Math.min(s.vis, 1 - sst(0, 0.8, t - e.t)); }
    else if (e.k === 'side') s.side = e.side;
    else if (e.k === 'tag') s.status = e.text;
    else if (e.k === 'boat') s.boat = e.boat;
    else if (e.k === 'size') { s.size = e.size; if (e.note !== undefined) s.note = e.note; }
    else {
      const u0 = clamp((t - e.t) / (e.t1 - e.t), 0, 1), u = u0 * u0 * (3 - 2 * u0);
      pathAt(e, u, _q); s.x = _q.x; s.z = _q.z; s.dx = _q.dx; s.dz = _q.dz;
      s.moving = u0 < 1; s.mv = e; s.u = u; s.place = e.place; s.near = e.near; s.since = t - e.t1;
      // 行军时牌子上写“去做什么”，到了以后写“在做什么”
      s.act = t < Math.max(e.hold, e.t1 + 2) ? e.tag : null; s.status = u0 >= 1 ? (e.then === undefined ? null : e.then) : null;
    }
  }
  return s;
}

function buildFx() {
  for (const b of S.beats) for (const f of b.raw.fx || []) {
    const p = S.P[f.at], t0 = b.t0 + (f.delay || 0);
    S.fx.push({ type: f.type, big: !!f.big, x: p.x, z: p.z, place: f.at, t0, t1: f.dur ? t0 + f.dur : b.act.end });
  }
}
export function beatAt(t) {
  let r = S.beats[0];
  for (const b of S.beats) { if (b.t0 <= t) r = b; else break; }
  return r;
}
export function actAt(t) { let r = S.acts[0]; for (const a of S.acts) if (a.start <= t) r = a; return r; }
export function vgAt(t) { for (const v of S.vgs) if (t >= v.t0 && t < v.t1) return v; return null; }

// 当前节拍“在讲”的地名和部队：字幕里提到的、这一拍有行动的；全景时只突出这些，其余淡出
const _focus = new Map();
export function focusAt(t) {
  const b = beatAt(t); if (_focus.has(b)) return _focus.get(b);
  const txt = b.text || '', places = new Set(), toks = new Set();
  for (const p of Object.values(S.P)) if (p.name && (txt.includes(p.name) || (p.name.length > 2 && txt.includes(p.name.slice(-2))))) places.add(p.id);
  for (const m of (b.raw.moves || [])) { toks.add(m.id); const add = id => { if (S.P[id] && !S.P[id].hidden) places.add(id); }; if (m.to) add(m.to); if (m.at) add(m.at); }
  for (const o of Object.values(S.tok)) for (const nm of (o.name || '').split(/[　 ]/)) if (nm.length >= 2 && txt.includes(nm)) toks.add(o.id);
  const r = { places, toks }; _focus.set(b, r); return r;
}
