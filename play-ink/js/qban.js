// Q 版水墨兵牌：每支部队是一位大头主将，身边几名小兵和旗手，站在舆图上；行军时迈步，和敌军相遇就交手
import * as THREE from 'three';
import { human, beast, poseActor, atlasTex, INK, GOLD, RED, WHITE } from './chars.js';

const C = { cao: 0xc0442f, yuan: 0xd6a63c, liu: 0x4f8a78 };
const LIGHT = { cao: 0xe9b4a4, yuan: 0xefd8a0, liu: 0xb4d4c8 };
const face = (o = {}) => Object.assign({ eye: 'dot', brow: 'thick', mouth: 'line', blush: 1 }, o);
// 主将造型：靠冠、须、服色、兵器区分（不用演义的青龙偃月刀等）
export const GEN = {
  cao_main: { n: '曹操', robe: 0xb8402f, trim: GOLD, belt: GOLD, face: face({ eye: 'kind', mouth: 'smile', mustache: 1, goatee: 1 }), acc: ['hair', 'topknot', ['cape', 0x8a2a22]], prop: 'sword', fat: 1.05 },
  yuan_main: { n: '袁绍', robe: 0xd6a63c, trim: 0x8a5a1a, belt: 0x8a5a1a, face: face({ mustache: 1, goatee: 1, brow: 'soft' }), acc: ['hair', 'topknot', ['cape', 0xb8862a]], prop: 'whisk', fat: 1.18 },
  guanyu: { n: '关羽', robe: 0x3f7a5a, skin: 0xc8644a, face: face({ eye: 'line', brow: 'thick', blush: 0 }), acc: ['hair', 'bun', ['beardLong', INK, 1.0]], prop: 'spear', horse: 0xa8402a },
  liubei: { n: '刘备', robe: 0x4f8a78, face: face({ eye: 'kind', mouth: 'smile' }), acc: ['hair', 'topknot', 'bigEars'], prop: 'sword' },
  yanliang: { n: '颜良', robe: 0xc89a3a, face: face({ brow: 'angry', mustache: 1 }), acc: [['ironHelm', 0x4a4c52], 'beardFull'], prop: 'spear' },
  wenchou: { n: '文丑', robe: 0xc89a3a, face: face({ brow: 'angry', mouth: 'frown' }), acc: [['ironHelm', 0x4a4c52], 'beard3'], prop: 'spear', horse: 0x6a5a4a },
  chunyu: { n: '淳于琼', robe: 0xd6a63c, face: face({ mustache: 1 }), acc: ['hair', 'topknot', 'beardFull'], prop: 'sword', fat: 1.12 },
  zhanghe: { n: '张郃', robe: 0xc89a3a, face: face({}), acc: [['ironHelm', 0x5a4c3a]], prop: 'spear' },
  yuan_west: { n: '袁军', robe: 0xc89a3a, face: face({}), acc: [['ironHelm', 0x5a4c3a]], prop: 'spear' },
  caohong: { n: '曹洪', robe: 0xb8402f, face: face({ brow: 'angry' }), acc: [['ironHelm', 0x4a4c52], 'beard3'], prop: 'dao' },
  yujin: { n: '于禁', robe: 0xb8402f, face: face({}), acc: [['ironHelm', 0x4a4c52]], prop: 'spear' },
  yuejin: { n: '乐进', robe: 0xb8402f, face: face({}), acc: [['ironHelm', 0x4a4c52]], prop: 'spear' },
  xuhuang: { n: '徐晃', robe: 0xb8402f, face: face({ mustache: 1 }), acc: [['ironHelm', 0x4a4c52]], prop: 'axe', horse: 0x5a4a3a },
  caoren: { n: '曹仁', robe: 0xb8402f, face: face({ mustache: 1 }), acc: [['ironHelm', 0x4a4c52]], prop: 'spear', horse: 0x8a6a4a },
  xuyou: { n: '许攸', robe: 0x8a7a9a, trim: GOLD, face: face({ eye: 'line', mouth: 'smile', goatee: 1 }), acc: ['hair', 'topknot'], prop: 'scroll' },
  gaolan: { n: '高览', robe: 0xc89a3a, face: face({ mustache: 1 }), acc: [['ironHelm', 0x5a4c3a], 'beard3'], prop: 'spear' },
  tianfeng: { n: '田丰', robe: 0x6a6a5a, face: face({ brow: 'angry', mouth: 'frown' }), acc: ['hair', 'oldBun', 'beardLong'], prop: 'cane' },
  jushou: { n: '沮授', robe: 0x5a6a7a, face: face({ mouth: 'frown' }), acc: ['hair', 'topknot', 'beard3'], prop: 'scroll' },
  liupi: { n: '刘辟', robe: 0x9a7a4a, face: face({}), acc: [['scarf', 0xd8b43a]], prop: 'club' },
};
export function soldier(side, k) {
  const sp = { robe: C[side], tile: undefined, face: face({ blush: 1, brow: 0 }), acc: [['ironHelm', side === 'yuan' ? 0x6a5a3a : 0x4a4c52]], prop: k % 3 === 0 ? 'banner' : 'spear', propc: C[side] };
  const a = human(sp); a.ph = k * 1.7; return a;
}
export function horse(c) { return beast({ kind: 'q', robe: c, face: { eye: 'dot', mouth: 'no', ex: .15, nose: 0 }, acc: [['horseHead', c, INK]], saddle: WHITE, hs: .82 }); }
// 一支部队：主将居中靠前，小兵在后排成两三排；size 越大兵越多
export function makeUnit(id, def) {
  const g = new THREE.Group(), sp = GEN[id] || { robe: C[def.side], face: face({}), acc: [['ironHelm', 0x4a4c52]], prop: 'spear' };
  const actors = [];
  const gen = human(Object.assign({}, sp)); gen.ph = id.length;
  if (sp.horse) { const h = horse(sp.horse); h.root.scale.setScalar(1.25); g.add(h.root); actors.push({ a: h, ride: true }); gen.root.position.set(0, 1.05, -.05); h.root.add(gen.root); gen.root.scale.setScalar(.8); actors.push({ a: gen, gen: true, onHorse: true }); }
  else { gen.root.scale.setScalar(1.25); g.add(gen.root); actors.push({ a: gen, gen: true }); }
  const n = Math.min(9, 2 + (def.size || 2));
  for (let k = 0; k < n; k++) { const s = soldier(def.side, k), row = Math.floor(k / 4), col = k % 4 - 1.5; s.root.position.set(col * 1.05 + (row % 2) * .5, 0, -1.3 - row * 1.05); s.root.scale.setScalar(.72); g.add(s.root); actors.push({ a: s }); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; } });
  return { g, actors, gen };
}
export function poseUnit(U, mode, t) {
  for (const A of U.actors) {
    if (A.ride) { poseActor(A.a, mode === 'idle' ? 'idle' : 'run', t); continue; }
    if (A.onHorse) { poseActor(A.a, mode === 'fight' ? 'fight' : 'ride', t); continue; }
    poseActor(A.a, mode === 'walk' ? 'walk' : mode === 'fight' ? 'fight' : mode === 'rout' ? 'run' : 'idle', t);
  }
}
export { atlasTex };

// 单个人物（名场面用）；骑马的返回马和人
export function person(id, o = {}) { const sp = Object.assign({}, GEN[id], o); const a = human(sp); a.ph = (id.length * 1.3) % 6; return a; }
export function rider(id, o = {}) {
  const sp = Object.assign({}, GEN[id], o), h = horse(o.horse || sp.horse || 0x6a5a4a), a = human(sp);
  a.root.position.set(0, 1.05, -.05); a.root.scale.setScalar(.8); h.root.add(a.root); h.ph = id.length; a.ph = id.length;
  return { root: h.root, h, a };
}
export { poseActor, human };
