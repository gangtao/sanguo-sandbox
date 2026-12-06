// 界面：字幕、事件标签、进度条、地名与兵牌标签（屏幕避让）
import { S, SIDECSS, clamp, sst, actAt, MAPW, MAPH, X, Z, focusAt, isMajor } from './data.js';
import { C, project } from './camera.js';
import { T as TER, groundY } from './terrain.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, parent, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; parent && parent.appendChild(e); return e; };
export const UI = { tok: {}, place: {}, geo: [], edge: [], onSeek: null, onFocus: null };
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function buildUI(api) {
  UI.api = api;
  const L = $('labels');
  for (const p of Object.values(S.P)) {
    if (p.offmap) continue;
    const e = el('div', 'lb place' + (p.minor ? ' minor' : ''), L, p.name); e.onclick = () => api.focusPlace(p);
    UI.place[p.id] = { e, p, w: 0, h: 0, last: 0 };
  }
  for (const o of Object.values(S.tok)) {
    const e = el('div', 'lb tok', L); e.style.setProperty('--c', SIDECSS[o.side]);
    el('b', '', e, o.name); el('i', '', e);
    e.onclick = () => api.focusToken(o);
    UI.tok[o.id] = { e, o, txt: '', w: 0, h: 0, last: 0 };
  }
  const R = S.rivers.rivers, at = (name, f) => { const r = R.find(r => r.name === name), p = r.pts[Math.floor(r.pts.length * f)]; return [X(p[0]), Z(p[1])]; };
  const geo = [['江（长江）', 'river', [at('江', 0.16), at('江', 0.5), at('江', 0.86)]], ['夷水（清江）', 'river', [at('夷水', 0.45), at('夷水', 0.7)]], ['沮漳水', 'river sm', [at('沮漳水', 0.35)]],
    ['巫峡', 'river sm', [[X(110.12), Z(31.0)]]], ['西陵峡', 'river sm', [[X(110.98), Z(30.8)]]],
    ['巫山', 'mount', [[X(110.05), Z(31.28)]]], ['武陵山', 'mount', [[X(110.25), Z(30.12)]]], ['荆山', 'mount', [[X(111.42), Z(31.3)]]]];
  for (const [name, cls, pts] of geo) { const e = el('div', 'lb geo ' + cls, L, name); UI.geo.push({ e, pts, w: 0, h: 0, sm: cls.includes('sm') }); }
  const EX = MAPW / 2 + 9, SZ = MAPH / 2 + 9, bt = (a, i) => S.acts.find(x => x.id === a).beats[i], P = S.P;
  const edges = [['樊城 · 襄阳', 'wei', 'north', P.xiangyang.x, -SZ, 0, S.acts[1].start],
    ['成都', 'shu', 'west', -EX, P.chengdu.z, S.acts[1].start, 1e9], ['江州', 'shu', 'west', -EX, P.jiangzhou.z, bt('after', 2).t0, bt('after', 3).t0], ['阆中 · 张飞', 'shu', 'west', -EX, P.langzhong.z, bt('march', 1).t0, bt('march', 2).t0],
    ['武昌 · 孙权', 'wu', 'east', EX, P.wuchang.z, bt('march', 2).t0 + 6, 1e9], ['武陵 · 五溪蛮夷', 'shu', 'south', P.wuling.x, SZ, bt('march', 4).t0, bt('after', 2).t0],
    ['魏 · 曹丕', 'wei', 'north', P.xiangyang.x, -SZ, bt('march', 5).t0, 1e9]];
  for (const [name, side, dir, x, z, t0, t1] of edges) { const e = el('div', 'lb edge ' + dir, L); e.style.setProperty('--c', SIDECSS[side]); el('span', '', e, name); el('em', '', e); UI.edge.push({ e, x, z, t0, t1, dir, w: 0, h: 0 }); }
  // 进度条
  const tr = $('track'), bar = $('bar');
  let lastSeg = null;
  for (const a of S.acts) {
    const l = a.start / S.TOTAL * 100, w = (a.end - a.start) / S.TOTAL * 100;
    const sg = el('div', 'seg', bar); sg.style.left = l + '%'; sg.style.width = w + '%';
    if (lastSeg && lastSeg.name === a.seg) { lastSeg.end = a.end; sg.classList.add('joined'); } else lastSeg = { name: a.seg, start: a.start, end: a.end, e: el('div', 'date', $('dates'), a.seg) };
    lastSeg.e.style.left = (lastSeg.start + lastSeg.end) / 2 / S.TOTAL * 100 + '%';
  }
  UI.marks = S.marks.map(m => { const d = el('div', 'dia', bar); d.style.left = m.t / S.TOTAL * 100 + '%'; const lab = el('div', 'mk', $('marks'), m.name); lab.onclick = ev => { ev.stopPropagation(); api.seek(m.t + 0.01); }; return { m, d, lab }; });
  layoutMarks();
  let drag = false; const at2 = ev => { const r = bar.getBoundingClientRect(); api.seek(clamp((ev.clientX - r.left) / r.width, 0, 1) * S.TOTAL); };
  tr.addEventListener('pointerdown', ev => { drag = true; tr.setPointerCapture(ev.pointerId); at2(ev); });
  tr.addEventListener('pointermove', ev => drag && at2(ev)); tr.addEventListener('pointerup', () => drag = false); tr.addEventListener('pointercancel', () => drag = false);
  $('play').onclick = api.toggle; $('spd').onclick = api.speed; $('auto').onclick = api.auto;
}
export function layoutMarks() {
  const W = $('bar').getBoundingClientRect().width, rows = [-1e9, -1e9];
  for (const k of UI.marks) {
    const w = k.lab.offsetWidth + 6, x = k.m.t / S.TOTAL * W; let r = rows[0] <= x - w / 2 ? 0 : rows[1] <= x - w / 2 ? 1 : (rows[0] <= rows[1] ? 0 : 1);
    const cx = Math.max(x, rows[r] + w / 2); rows[r] = cx + w / 2;
    k.lab.style.left = cx + 'px'; k.lab.dataset.r = r; k.lab.style.setProperty('--dx', (x - cx) + 'px');
  }
  const dl = [...$('dates').children]; let end = -1e9;
  for (const d of dl) { d.style.visibility = ''; const r = d.getBoundingClientRect(); if (r.left < end + 4) d.style.visibility = 'hidden'; else end = r.right; }
}

let lastBeat = null, lastAct = null, lastSeal = null;
const SEAL = { spring: ['春', '#5f9a6a'], summer: ['夏', '#2f8a6a'], autumn: ['秋', '#b9772a'], winter: ['冬', '#6f8fb0'], cold: ['冬', '#7f8f9a'] }, TOD = { dawn: ['晨', '#c58a6a'], dusk: ['昏', '#c9742a'], night: ['夜', '#3a4a78'] };
export function updateHUD(t, playing, speed, manual) {
  const a = actAt(t), lead = t < a.beats[0].t0;
  let b = a.beats[0]; for (const x of a.beats) if (x.t0 <= t) b = x;
  const key = lead ? 'lead' + a.id : b.gi;
  if (key !== lastBeat) {
    lastBeat = key; $('subt').textContent = lead ? '' : b.text;
    $('quote').textContent = lead || !b.quote ? '' : `“${b.quote}”`; $('src').textContent = lead || !b.quote ? '' : b.src;
  }
  if (a !== lastAct) { lastAct = a; $('tag').innerHTML = ''; el('b', '', $('tag'), a.title); el('span', '', $('tag'), a.date); UI.seal = el('i', '', $('tag')); UI.seal.id = 'season'; UI.tod = el('i', 'tod', $('tag')); lastSeal = null; $('ctitle').textContent = a.title; $('cdate').textContent = a.date; $('ccause').textContent = a.cause; }
  // 季节和时辰的小印：春夏秋冬；晨、昏、夜
  const sb = lead ? a.beats[0] : b, sk = sb.season + sb.light;
  if (sk !== lastSeal) { lastSeal = sk; const se = SEAL[sb.season] || SEAL.autumn, td = TOD[sb.light]; UI.seal.textContent = se[0]; UI.seal.style.setProperty('--sc', se[1]); UI.tod.textContent = td ? td[0] : ''; UI.tod.style.display = td ? '' : 'none'; if (td) UI.tod.style.setProperty('--sc', td[1]); }
  const dt = t - a.start, co = sst(0, 0.5, dt) * (1 - sst(2.7, 3.3, dt));
  $('labels').style.opacity = (1 - 0.88 * co).toFixed(2); // 段落题卡出现时，地名和兵牌让开
  $('card').style.opacity = co.toFixed(3); $('card').style.visibility = co > 0.01 ? 'visible' : 'hidden';
  $('sub').style.opacity = lead ? 0 : sst(0, 0.35, t - b.t0).toFixed(2);
  $('fill').style.width = t / S.TOTAL * 100 + '%'; $('knob').style.left = t / S.TOTAL * 100 + '%';
  $('time').textContent = fmt(t) + ' / ' + fmt(S.TOTAL);
  $('play').classList.toggle('on', playing); $('spd').textContent = speed === 1 ? '常速' : speed === 2 ? '两倍' : speed === 4 ? '四倍' : '半速';
  $('auto').style.display = manual ? 'block' : 'none';
  for (const k of UI.marks) k.d.classList.toggle('past', k.m.t <= t), k.lab.classList.toggle('past', k.m.t <= t);
}

// ───── 标签布局 ─────
const hit = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const _p = { x: 0, y: 0, ppu: 1 };
function measure(L) { L.w = L.e.offsetWidth; L.h = L.e.offsetHeight; }
function put(L, r) { L.e.style.transform = `translate(${Math.round(r.x0)}px,${Math.round(r.y0)}px)`; if (!L.on) { L.e.style.visibility = 'visible'; L.on = true; } }
function hide(L) { if (L.on !== false) { L.e.style.visibility = 'hidden'; L.on = false; } }
const rect = (x, y, w, h) => ({ x0: x, y0: y, x1: x + w, y1: y + h });

export function layoutLabels(act, stage, t, snap) {
  const W = C.W, H = C.H, sp = Math.sin(C.cur.p), obst = [], placed = [];
  const bottom = H - C.off - 4, tagR = $('tag').getBoundingClientRect();
  const ui = [rect(-50, bottom, W + 100, 400), rect(0, 0, tagR.right + 8, tagR.bottom + 6), rect(-100, -100, W + 200, 104), rect(-100, 0, 104, H), rect(W - 4, 0, 100, H)];
  if (C.manual) ui.push(rect(W - 170, 0, 170, 52));
  const free = (r, extra) => { for (const o of obst) if (hit(r, o)) return false; for (const o of placed) if (hit(r, o)) return false; for (const o of ui) if (hit(r, o)) return false; if (extra) for (const o of extra) if (hit(r, o)) return false; return true; };
  let stR = null;
  if (stage) { const P = stage.vg.P; project(P.x, stage.g.position.y, P.z, _p); const k = stage.g.scale.x; stR = rect(_p.x - 11.5 * _p.ppu * k, _p.y - (11 * sp + 8) * _p.ppu * k, 23 * _p.ppu * k, (22 * sp + 9) * _p.ppu * k); obst.push(stR); }
  // 人物与城池占位
  for (const T of act) {
    const s = T.scr, hw = T.rad * s.ppu * 0.95, mounted = T.figs[0].mount ? 0.8 : 0;
    T.box = { x0: s.x - hw, x1: s.x + hw, y0: s.y - (3.2 + mounted) * T.s * s.ppu, y1: s.y + Math.max(T.rad * sp * 0.75, 0.5 * T.s) * s.ppu };
    T.ringY = s.y + T.rad * sp * s.ppu; obst.push(T.box);
  }
  const cityR = {};
  for (const c of TER.cities) { if (!c.g.visible) continue; const hw = c.s * 1.25 * c.scr.ppu; const r = cityR[c.p.id] = { x0: c.scr.x - hw, x1: c.scr.x + hw, y0: c.scr.y - c.s * 1.5 * c.scr.ppu, y1: c.scr.y + hw * 0.75 }; obst.push(r); }
  // 图外色牌
  for (const L of UI.edge) {
    if (t < L.t0 || t >= L.t1) { hide(L); continue; }
    if (!L.w) measure(L);
    project(L.x, 0, L.z, _p); const d = L.dir;
    const r = d === 'south' ? rect(_p.x - L.w / 2, Math.min(_p.y - L.h / 2, bottom - L.h - 4), L.w, L.h) : d === 'north' ? rect(_p.x - L.w / 2, Math.max(_p.y - L.h / 2, 48), L.w, L.h)
      : d === 'west' ? rect(Math.max(_p.x - L.w * 0.7, 8), _p.y - L.h / 2, L.w, L.h) : rect(Math.min(_p.x - L.w * 0.3, W - L.w - 8), _p.y - L.h / 2, L.w, L.h);
    if (_p.x < -60 || _p.x > W + 60 || _p.y < -10 || _p.y > bottom + 60) { hide(L); continue; } // 图框那一边不在画面里时不显示
    put(L, r); placed.push(r);
  }
  // 兵牌标签：正在讲的部队（行军中、这一拍有行动、字幕提到）写全，其余只写名字
  const F = focusAt(t), far = sst(200, 560, C.cur.d), near = C.cur.d < 150;
  const tokRect = {};
  for (const T of act) {
    const L = UI.tok[T.o.id], st = T.st, pl = S.P[st.place];
    const hot = near || st.moving || F.toks.has(T.o.id);
    if (far > .6 && !hot) { hide(L); continue; } // 全景只给正在讲的部队挂名牌，其余只留小人
    if (L.hot !== hot) { L.hot = hot; L.e.classList.toggle('slim', !hot); L.w = 0; }
    const note = st.note === undefined ? '兵数史书未载' : st.note;
    const txt = hot ? (st.act || st.status || '') : '';  // 牌子只写主将名；正在行动的再加一句“去做什么”。兵力和出处放在悬停提示里
    if (txt !== L.txt || note !== L.note || L.side !== st.side || L.name !== st.name) { L.txt = txt; L.note = note; L.side = st.side; L.name = st.name; L.e.firstChild.textContent = st.name; L.e.lastChild.textContent = txt; L.e.lastChild.style.display = txt ? '' : 'none'; L.e.title = st.name + (note ? '　' + note : ''); L.e.style.setProperty('--c', SIDECSS[st.side]); L.w = 0; }
    if (!L.w) measure(L);
    const b = T.box, cx = T.scr.x, w = L.w, h = L.h, yb = Math.max(T.ringY, b.y1) + 2, cy = (b.y0 + b.y1) / 2;
    const cand = [[cx - w / 2, yb], [cx - w * 0.2, yb], [cx - w * 0.8, yb], [b.x1 + 4, b.y1 - h], [b.x0 - 4 - w, b.y1 - h], [cx - w / 2, yb + h + 3], [b.x1 + 4, cy - h / 2], [b.x0 - 4 - w, cy - h / 2], [cx, yb + h + 3], [cx - w, yb + h + 3], [cx - w / 2, yb + 2 * h + 6], [cx - w / 2, b.y0 - h - 2], [b.x1 + 4, b.y0], [b.x0 - 4 - w, b.y0], [b.x1 + 10, yb + h], [b.x0 - 10 - w, yb + h], [cx - w / 2, yb + 3 * h + 9]];
    let ok = null; const order = snap ? [...cand.keys()] : [L.last, ...cand.keys()];
    for (const i of order) { const r = rect(cand[i][0], cand[i][1], w, h); if (free(r)) { ok = r; L.last = i; break; } }
    if (T.scr.x < -40 || T.scr.x > W + 40 || T.scr.y < 0 || T.scr.y > bottom + 40) ok = null;
    if (ok) { put(L, ok); placed.push(ok); tokRect[T.o.id] = ok; } else hide(L);
    L.e.style.opacity = T.vis.toFixed(2);
  }
  for (const id in UI.tok) if (!act.some(T => T.o.id === id)) hide(UI.tok[id]);
  // 地名
  const stationed = {};
  for (const T of act) if (!T.st.moving && T.st.place && tokRect[T.o.id]) { const r = tokRect[T.o.id], q = stationed[T.st.place]; if (!q || r.y1 > q.y1) stationed[T.st.place] = r; }
  const pls = Object.values(UI.place).sort((a, b) => (F.places.has(b.p.id) ? 2 : 0) - (F.places.has(a.p.id) ? 2 : 0) + (a.p.minor ? 1 : 0) - (b.p.minor ? 1 : 0));
  for (const L of pls) {
    const cr = cityR[L.p.id]; if (!cr) { hide(L); continue; }
    // 全景只标要地和正在讲的地方；中景再加次要地名，近景全标
    const hotP = F.places.has(L.p.id), show = hotP || near || (isMajor(L.p) ? true : far < .5 && !L.p.minor) || (far < .15 && L.p.minor);
    if (!show) { hide(L); continue; }
    if (L.hotP !== hotP) { L.hotP = hotP; L.e.classList.toggle('hot', hotP); L.w = 0; }
    if (!L.w) measure(L);
    const w = L.w, h = L.h, cx = (cr.x0 + cr.x1) / 2, cy = (cr.y0 + cr.y1) / 2, cand = [], sr = stationed[L.p.id];
    if (sr) cand.push([(sr.x0 + sr.x1) / 2 - w / 2, sr.y1 + 1], [sr.x1 + 6, sr.y0 + (sr.y1 - sr.y0 - h) / 2], [sr.x0 - 6 - w, sr.y0 + (sr.y1 - sr.y0 - h) / 2], [(sr.x0 + sr.x1) / 2 - w / 2, sr.y1 + h + 2]);
    cand.push([cx - w / 2, cr.y1 + 1], [cr.x1 + 3, cy - h / 2], [cr.x0 - 3 - w, cy - h / 2], [cx - w / 2, cr.y0 - h - 1], [cr.x1 + 2, cr.y1 - 2], [cr.x0 - 2 - w, cr.y1 - 2], [cr.x1 + 2, cr.y0 - h + 2], [cr.x0 - 2 - w, cr.y0 - h + 2], [cx - w / 2, cr.y1 + h + 2]);
    let ok = null; const own = [cr], others = obst.filter(o => o !== cr);
    const fr = r => { for (const o of others) if (hit(r, o)) return false; for (const o of placed) if (hit(r, o)) return false; for (const o of ui) if (hit(r, o)) return false; return !hit(r, cr); };
    if (!snap && L.last < cand.length && L.lastN === cand.length) { const r = rect(cand[L.last][0], cand[L.last][1], w, h); if (fr(r)) ok = r; }
    if (!ok) for (let i = 0; i < cand.length; i++) { const r = rect(cand[i][0], cand[i][1], w, h); if (fr(r)) { ok = r; L.last = i; L.lastN = cand.length; break; } }
    if (ok) { put(L, ok); placed.push(ok); } else hide(L);
  }
  // 山川名
  for (const L of UI.geo) {
    if (!L.w) measure(L);
    let ok = null;
    if (!(L.sm && C.cur.d > 260)) for (const [x, z] of L.pts) { project(x, groundY(x, z), z, _p); const r = rect(_p.x - L.w / 2, _p.y - L.h / 2, L.w, L.h); if (free(r)) { ok = r; break; } }
    if (ok) { put(L, ok); placed.push(ok); } else hide(L);
  }
}
