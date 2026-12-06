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
  { id: 'yanliang', act: 'baima_relief', b0: 3, b1: 4, place: 'baima', shake: [0.47], cams: [[0, 0, 0, 1, 0], [0.36, 1.4, 0.4, 0.8, -12], [0.66, 0, 0, 1, 0]] }, // cams：戏台分镜 [τ, dx, dz, 距离倍数, 朝向°]
  { id: 'jushou', act: 'yanjin', b0: 1, b1: 1, place: 'yanjin', oz: -10, cams: [[0, 0, 0, 1, 12], [0.45, -1.2, 1.0, 0.74, 0]] }, // oz：戏台搭在地名北边（河北岸渡口） // shake：冲击的一下（刺倒、楼塌），镜头抖一抖
  { id: 'yanjin', act: 'yanjin', b0: 2, b1: 5, place: 'yanjin', cz: -1.2, shake: [3.44] },
  { id: 'towers', act: 'standoff', b0: 2, b1: 5, place: 'guandu', cz: -2.4, shake: [1.96, 2.5, 3.0] }, // cz：台上有高道具时镜头再往台后偏一点
  { id: 'xuyou', act: 'wuchao', b0: 0, b1: 1, place: 'guandu', night: 1, cams: [[0, 0, 0, 1, 0], [1.0, 0, -0.6, 0.84, 0]] },
  { id: 'wuchao', act: 'wuchao', b0: 4, b1: 6, place: 'wuchao', night: 1, shake: [2.52], cams: [[0, 0, 0, 1, 0], [1.0, -1, 0.4, 0.92, -12], [2.0, 2.4, -1.2, 0.86, 14]] },
  { id: 'yuantan', act: 'collapse', b0: 0, b1: 0, place: 'guandu', oz: -16, cams: [[0, 0, 0, 1, -10], [0.55, -3.5, 0, 1.05, 0]] },
  { id: 'surrender', act: 'collapse', b0: 1, b1: 1, place: 'guandu', cams: [[0, 0, 0, 1, 0], [0.75, 2.2, 0.4, 0.86, -10]] },
  { id: 'burn', act: 'epilogue', b0: 0, b1: 0, place: 'guandu', cams: [[0, 0, 0, 1.05, 0], [0.5, 0, 0.6, 0.8, 0]] },
];
const MARKS = [['刘备反', 'liubei', 0], ['破刘备', 'liubei', 2], ['围白马', 'baima_siege', 1], ['斩颜良', 'baima_relief', 3], ['斩文丑', 'yanjin', 5],
  ['关羽归刘', 'regroup', 1], ['连营对峙', 'standoff', 0], ['霹雳车', 'standoff', 3], ['地道长堑', 'standoff', 5], ['烧粮车', 'supply', 0],
  ['许攸来投', 'wuchao', 0], ['火烧乌巢', 'wuchao', 6], ['张郃降', 'collapse', 1], ['袁军溃', 'collapse', 2]];
const SEG = { prologue: '建安四年', liubei: '五年正月', baima_siege: '五年二月', baima_relief: '夏四月', yanjin: '夏四月', regroup: '四月至七月', standoff: '八月至九月', supply: '九月至十月', wuchao: '冬十月', collapse: '冬十月', epilogue: '五年冬' };
const LIGHT = { overcast: 'day', day: 'day', harsh: 'sunny', sunny: 'sunny', dusk: 'dusk', dark: 'night', night: 'night', dawn: 'dawn' };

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
  // 紧贴黄河北岸的地方（如黎阳）：驻军排在城北，不压到河上、不和南岸的部队混在一起
  for (const q of Object.values(S.P)) { if (q.offmap) continue; const dz = (q.lat - riverLat(q.lon)) * KZ; q.north = dz > 5 && dz < 16; }
  // 时间轴
  let t = 0;
  for (const a of D.acts) {
    const act = { id: a.id, title: a.title.replace(/^.*·\s*/, ''), date: a.date.replace(/（\d+）/g, ''), cause: a.cause, light: LIGHT[a.light] || 'day', season: a.season || 'autumn', seg: SEG[a.id], start: t, beats: [] };
    let bt = t + LEAD, map = 'wide';
    a.beats.forEach((b, i) => {
      const n = b.text.length, nx = a.beats[i + 1];
      let d = Math.max(3 + 0.19 * n, b.hold || 0, nx ? nx.t - b.t : 0);
      // 同一支部队在一拍里连走几段时首尾相接，节拍要等最后一段走完
      const busy = {};
      for (const m of b.moves || []) if (m.to) { const e = Math.max(m.delay || 0, busy[m.id] || 0) + (m.fast ? 4 : m.slow ? 9 : 6); busy[m.id] = e; d = Math.max(d, e + 1.5); }
      if (!nx) d += 1.5;
      if (b.map) map = b.map;
      const beat = { act, i, t0: bt, t1: bt + d, d, light: LIGHT[b.light] || act.light, season: b.season || act.season, calm: !!b.calm, wind: b.wind || 0, text: b.text, quote: b.quote, src: D.sources[b.src] || '', map, raw: b, gi: S.beats.length };
      act.beats.push(beat); S.beats.push(beat); bt += d;
    });
    act.end = bt; t = bt; S.acts.push(act);
  }
  S.TOTAL = t;
  const beatOf = (aid, i) => S.acts.find(a => a.id === aid).beats[i];
  S.vgs = VG.map(v => { const b0 = beatOf(v.act, v.b0), b1 = beatOf(v.act, v.b1); return { ...v, t0: b0.t0, t1: b1.t1, beats: S.acts.find(a => a.id === v.act).beats.slice(v.b0, v.b1 + 1), P: v.oz || v.ox ? { ...S.P[v.place], x: S.P[v.place].x + (v.ox || 0), z: S.P[v.place].z + (v.oz || 0) } : S.P[v.place] }; });
  for (const v of S.vgs) for (const b of v.beats) b.vg = v;
  S.shakes = []; for (const v of S.vgs) for (const tau of v.shake || []) { const b = v.beats[Math.min(v.beats.length - 1, Math.floor(tau))]; S.shakes.push(b.t0 + (tau - Math.floor(tau)) * b.d); }
  S.marks = MARKS.map(([name, a, i]) => ({ name, t: beatOf(a, i).t0 }));
  S.bankDist = bankDist;
  buildTokens(); buildFx();
}

const bankDist = (x, z) => ((-z / KZ + LAT0) - riverLat(x / KX + LON0)) * KZ; // 到黄河的南北距离，北正南负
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
    if (m.at) { const p = S.P[m.at]; T = Math.max(T, last[m.id]); o.ev.push({ k: 'at', t: T, x: p.x, z: p.z, place: m.at, then: m.tag || null }); cur[m.id] = { x: p.x, z: p.z, place: m.at }; last[m.id] = T; }
    else if (m.to) {
      const p = S.P[m.to], c = cur[m.id]; T = Math.max(T, last[m.id]);
      const dur = m.fast ? 4 : m.slow ? 9 : 6, st = m.stop || 1;
      let ex = lerp(c.x, p.x, st), ez = lerp(c.z, p.z, st);
      if (m.bank === 'north') { const lat = riverLat(ex / KX + LON0) + 0.075; ez = Math.min(ez, Z(lat)); }
      const dx = ex - c.x, dz = ez - c.z, len = Math.hypot(dx, dz), sg = hash(b.gi * 7 + o.idx) > 0.5 ? 1 : -1;
      let bow = len > 30 ? 0.13 * sg : 0;
      // 不渡河的行军不能画到河对岸去：两种弯向里挑不越河的一种
      if (len > 12 && !m.cross && !S.P[m.to].offmap && !(c.place && S.P[c.place].offmap)) {
        // 渡口、河边的城（延津、白马）算在河上，跟另一头同岸；两头都在河边就走南岸
        const da = bankDist(c.x, c.z), db = bankDist(ex, ez), sa = Math.abs(da) < 5 ? 0 : Math.sign(da), sb = Math.abs(db) < 5 ? 0 : Math.sign(db);
        if (!(sa && sb && sa !== sb)) {
          const sd = sa || sb || -1, cnt = bw => { let n = 0; for (let i = 1; i < 12; i++) { const u = i / 12, a = 1 - u, mx = (c.x + ex) / 2 - dz * bw, mz = (c.z + ez) / 2 + dx * bw; if (bankDist(a * a * c.x + 2 * a * u * mx + u * u * ex, a * a * c.z + 2 * a * u * mz + u * u * ez) * sd < -2.5) n++; } return n; };
          let best = bow, bn = cnt(bow); for (const bw of [-bow, 0.22 * sg, -0.22 * sg, 0.34 * sg, -0.34 * sg]) { if (!bn) break; const n = cnt(bw); if (n < bn) { bn = n; best = bw; } } bow = best;
        }
      }
      o.ev.push({ k: 'to', t: T, t1: T + dur, x0: c.x, z0: c.z, x: ex, z: ez, cx: (c.x + ex) / 2 - dz * bow, cz: (c.z + ez) / 2 + dx * bow, len, place: m.to, from: c.place, near: st < 1, night: !!m.night, fast: !!m.fast, cross: !!m.cross, tag: m.tag || null, then: m.then, hold: b.t1, rout: b.act.id === 'collapse' && m.id === 'yuan_main' });
      (b.mvs ||= []).push({ o, e: o.ev[o.ev.length - 1] });
      cur[m.id] = { x: ex, z: ez, place: m.to }; last[m.id] = T + dur;
    }
    else if (m.tag !== undefined) o.ev.push({ k: 'tag', t: T, text: m.tag || null });
    else if (m.gone) { T = Math.max(T, last[m.id]); o.ev.push({ k: 'gone', t: T }); }
    else if (m.side) o.ev.push({ k: 'side', t: T, side: m.side });
    else if (m.size !== undefined) o.ev.push({ k: 'size', t: T, size: m.size, note: m.note });
  }
}

// 任意时刻的部队状态（纯函数）
export function tokenAt(o, t) {
  const s = { id: o.id, vis: 0, x: 0, z: 0, moving: false, side: o.side, size: o.size, note: o.note, place: null, near: false, mv: null, u: 0, dx: 0, dz: 0, act: null, status: null };
  if (o.pos0) { s.vis = 1; s.x = o.pos0.x; s.z = o.pos0.z; s.place = o.pos0.place; }
  for (const e of o.ev) {
    if (e.t > t) break;
    if (e.k === 'at') { s.vis = sst(0, 0.6, t - e.t); s.x = e.x; s.z = e.z; s.place = e.place; s.near = false; s.moving = false; s.mv = null; s.act = null; s.status = e.then; }
    else if (e.k === 'gone') { s.vis = Math.min(s.vis, 1 - sst(0, 0.8, t - e.t)); }
    else if (e.k === 'side') s.side = e.side;
    else if (e.k === 'tag') s.status = e.text;
    else if (e.k === 'size') { s.size = e.size; if (e.note !== undefined) s.note = e.note; }
    else {
      const u0 = clamp((t - e.t) / (e.t1 - e.t), 0, 1), u = u0 * u0 * (3 - 2 * u0), a = 1 - u;
      s.x = a * a * e.x0 + 2 * a * u * e.cx + u * u * e.x; s.z = a * a * e.z0 + 2 * a * u * e.cz + u * u * e.z;
      s.dx = 2 * a * (e.cx - e.x0) + 2 * u * (e.x - e.cx); s.dz = 2 * a * (e.cz - e.z0) + 2 * u * (e.z - e.cz);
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
