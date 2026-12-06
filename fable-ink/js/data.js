// 剧本数据、时间轴、部队状态重算
export const KX = 100, KZ = 122.1, LON0 = 114.1, LAT0 = 35.175;
export const MAPW = 240, MAPH = 2.65 * KZ, MARGIN = 26;
export const X = lon => (lon - LON0) * KX, Z = lat => -(lat - LAT0) * KZ;
export const SIDE = { cao: 0xc9523c, yuan: 0xd8a634, liu: 0x3f9c8c };
export const SIDECSS = { cao: '#c9523c', yuan: '#c9962a', liu: '#3f9c8c' };
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const sst = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export const S = { D: null, rivers: null, meta: null, P: {}, acts: [], beats: [], TOTAL: 0, tok: {}, fx: [], vgs: [], marks: [] };
const LEAD = 3.2;

// 名场面：act、起止节拍
const VG = [
  { id: 'tianfeng', act: 'liubei', b0: 3, b1: 3, place: 'ye' },
  { id: 'yanliang', act: 'baima_relief', b0: 3, b1: 4, place: 'baima' },
  { id: 'yanjin', act: 'yanjin', b0: 2, b1: 5, place: 'yanjin' },
  { id: 'towers', act: 'standoff', b0: 2, b1: 5, place: 'guandu' },
  { id: 'xuyou', act: 'wuchao', b0: 0, b1: 1, place: 'guandu', night: 1 },
  { id: 'wuchao', act: 'wuchao', b0: 4, b1: 6, place: 'wuchao', night: 1 },
  { id: 'surrender', act: 'collapse', b0: 1, b1: 1, place: 'guandu' },
  { id: 'burn', act: 'epilogue', b0: 0, b1: 0, place: 'guandu' },
];
const MARKS = [['刘备反', 'liubei', 0], ['破刘备', 'liubei', 2], ['围白马', 'baima_siege', 1], ['斩颜良', 'baima_relief', 3], ['斩文丑', 'yanjin', 5],
  ['关羽归刘', 'regroup', 1], ['连营对峙', 'standoff', 0], ['霹雳车', 'standoff', 3], ['地道长堑', 'standoff', 5], ['烧粮车', 'supply', 0],
  ['许攸来投', 'wuchao', 0], ['火烧乌巢', 'wuchao', 6], ['张郃降', 'collapse', 1], ['袁军溃', 'collapse', 2]];
const SEG = { prologue: '建安四年', liubei: '五年正月', baima_siege: '五年二月', baima_relief: '夏四月', yanjin: '夏四月', regroup: '四月至七月', standoff: '八月至九月', supply: '九月至十月', wuchao: '冬十月', collapse: '冬十月', epilogue: '五年冬' };
const LIGHT = { overcast: 'day', harsh: 'dusk', dark: 'night' };

export async function load() {
  const [D, rivers, meta] = await Promise.all(['guandu.json', 'map/rivers.json', 'map/meta.json'].map(u => fetch(u).then(r => r.json())));
  S.D = D; S.rivers = rivers; S.meta = meta;
  const EX = MAPW / 2 + MARGIN * 0.42, SZ = MAPH / 2 + MARGIN * 0.42;
  for (const [id, p] of Object.entries(D.places)) {
    if (id[0] === '_') continue;
    const q = { id, ...p, x: X(p.lon), z: Z(p.lat) };
    if (p.offmap === 'east') { q.x = EX; q.z = clamp(q.z, -MAPH / 2 + 20, MAPH / 2 - 20); }
    if (p.offmap === 'south') { q.z = SZ; }
    S.P[id] = q;
  }
  // 时间轴
  let t = 0;
  for (const a of D.acts) {
    const act = { id: a.id, title: a.title.replace(/^.*·\s*/, ''), date: a.date.replace(/（\d+）/g, ''), cause: a.cause, light: LIGHT[a.light] || 'day', seg: SEG[a.id], start: t, beats: [] };
    let bt = t + LEAD, map = 'wide';
    a.beats.forEach((b, i) => {
      const n = b.text.length, nx = a.beats[i + 1];
      let d = Math.max(3 + 0.2 * n, b.hold || 0, nx ? nx.t - b.t : 0);
      for (const m of b.moves || []) if (m.to) d = Math.max(d, (m.delay || 0) + (m.fast ? 4 : m.slow ? 9 : 6) + 1.5);
      if (!nx) d += 1.5;
      if (b.map) map = b.map;
      const beat = { act, i, t0: bt, t1: bt + d, d, text: b.text, quote: b.quote, src: D.sources[b.src] || '', map, raw: b, gi: S.beats.length };
      act.beats.push(beat); S.beats.push(beat); bt += d;
    });
    act.end = bt; t = bt; S.acts.push(act);
  }
  S.TOTAL = t;
  const beatOf = (aid, i) => S.acts.find(a => a.id === aid).beats[i];
  S.vgs = VG.map(v => { const b0 = beatOf(v.act, v.b0), b1 = beatOf(v.act, v.b1); return { ...v, t0: b0.t0, t1: b1.t1, beats: S.acts.find(a => a.id === v.act).beats.slice(v.b0, v.b1 + 1), P: S.P[v.place] }; });
  for (const v of S.vgs) for (const b of v.beats) b.vg = v;
  S.marks = MARKS.map(([name, a, i]) => ({ name, t: beatOf(a, i).t0 }));
  buildTokens(); buildFx();
}

function riverLat(lon) {
  const r = S.rivers.rivers[0].pts; let best = r[0], bd = 9;
  for (const p of r) { const d = Math.abs(p[0] - lon); if (d < bd) { bd = d; best = p; } }
  return best[1];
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
    const o = S.tok[m.id]; if (!o) continue;
    let T = b.t0 + (m.delay || 0);
    if (m.at) { const p = S.P[m.at]; T = Math.max(T, last[m.id]); o.ev.push({ k: 'at', t: T, x: p.x, z: p.z, place: m.at }); cur[m.id] = { x: p.x, z: p.z, place: m.at }; last[m.id] = T; }
    else if (m.to) {
      const p = S.P[m.to], c = cur[m.id]; T = Math.max(T, last[m.id]);
      const dur = m.fast ? 4 : m.slow ? 9 : 6, st = m.stop || 1;
      let ex = lerp(c.x, p.x, st), ez = lerp(c.z, p.z, st);
      if (m.bank === 'north') { const lat = riverLat(ex / KX + LON0) + 0.075; ez = Math.min(ez, Z(lat)); }
      const dx = ex - c.x, dz = ez - c.z, len = Math.hypot(dx, dz), sg = hash(b.gi * 7 + o.idx) > 0.5 ? 1 : -1;
      const bow = len > 30 ? 0.13 * sg : 0;
      o.ev.push({ k: 'to', t: T, t1: T + dur, x0: c.x, z0: c.z, x: ex, z: ez, cx: (c.x + ex) / 2 - dz * bow, cz: (c.z + ez) / 2 + dx * bow, len, place: m.to, from: c.place, near: st < 1, night: !!m.night, fast: !!m.fast, cross: !!m.cross, rout: b.act.id === 'collapse' && m.id === 'yuan_main' });
      (b.mvs ||= []).push({ o, e: o.ev[o.ev.length - 1] });
      cur[m.id] = { x: ex, z: ez, place: m.to }; last[m.id] = T + dur;
    }
    else if (m.gone) { T = Math.max(T, last[m.id]); o.ev.push({ k: 'gone', t: T }); }
    else if (m.side) o.ev.push({ k: 'side', t: T, side: m.side });
  }
}

// 任意时刻的部队状态（纯函数）
export function tokenAt(o, t) {
  const s = { id: o.id, vis: 0, x: 0, z: 0, moving: false, side: o.side, place: null, near: false, mv: null, u: 0, dx: 0, dz: 0 };
  if (o.pos0) { s.vis = 1; s.x = o.pos0.x; s.z = o.pos0.z; s.place = o.pos0.place; }
  for (const e of o.ev) {
    if (e.t > t) break;
    if (e.k === 'at') { s.vis = sst(0, 0.6, t - e.t); s.x = e.x; s.z = e.z; s.place = e.place; s.near = false; s.moving = false; s.mv = null; }
    else if (e.k === 'gone') { s.vis = Math.min(s.vis, 1 - sst(0, 0.8, t - e.t)); }
    else if (e.k === 'side') s.side = e.side;
    else {
      const u0 = clamp((t - e.t) / (e.t1 - e.t), 0, 1), u = u0 * u0 * (3 - 2 * u0), a = 1 - u;
      s.x = a * a * e.x0 + 2 * a * u * e.cx + u * u * e.x; s.z = a * a * e.z0 + 2 * a * u * e.cz + u * u * e.z;
      s.dx = 2 * a * (e.cx - e.x0) + 2 * u * (e.x - e.cx); s.dz = 2 * a * (e.cz - e.z0) + 2 * u * (e.z - e.cz);
      s.moving = u0 < 1; s.mv = e; s.u = u; s.place = e.place; s.near = e.near; s.since = t - e.t1;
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
export const MAJOR = new Set(['ye', 'xu', 'guandu', 'baima', 'yanjin', 'wuchao', 'liyang', 'yangwu']);
const _focus = new Map();
export function focusAt(t) {
  const b = beatAt(t); if (_focus.has(b)) return _focus.get(b);
  const txt = b.text || '', places = new Set(), toks = new Set();
  for (const p of Object.values(S.P)) if (p.name && txt.includes(p.name.replace(/（.*/, ''))) places.add(p.id);
  for (const m of (b.raw.moves || [])) { toks.add(m.id); if (m.to) places.add(m.to); if (m.at) places.add(m.at); }
  for (const o of Object.values(S.tok)) { const nm = (o.name || '').split(/[　 ]/)[0]; if (nm && nm.length >= 2 && txt.includes(nm)) toks.add(o.id); }
  const r = { places, toks }; _focus.set(b, r); return r;
}
