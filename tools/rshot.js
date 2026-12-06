// 审片用：node tools/rshot.js <outdir> [t...]；不给时间则每拍取开头+中段（戏台多取），并打印节拍表
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const VENDOR = '/home/user/sandbox/three';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: +(process.env.W || 1280), height: +(process.env.H || 720) } });
  p.on('console', m => m.type() === 'error' && console.log('console:', m.text()));
  p.on('pageerror', e => console.log('pageerror:', e.message));
  await p.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', r => { const rel = r.request().url().split('three@0.170.0/')[1]; r.fulfill({ path: path.join(VENDOR, rel), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto('http://127.0.0.1:8766/fable-ink/index.html?shot=1', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__info, null, { timeout: 300000 });
  const beats = await p.evaluate(async () => { const m = await import('./js/data.js'); return m.S.beats.map(b => ({ a: b.act.id, i: b.i, t0: b.t0, t1: b.t1, as: b.act.start, vg: b.vg ? b.vg.id : '', map: b.map, text: b.text })); });
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  let ts = process.argv.slice(3).map(Number);
  if (!ts.length) {
    for (const x of beats) { console.log(`${x.a}#${x.i} ${x.t0.toFixed(1)}-${x.t1.toFixed(1)} ${x.vg} ${x.map} ${x.text.slice(0, 26)}`);
      const d = x.t1 - x.t0; if (x.i === 0) ts.push(x.as + 1.6);
      if (x.vg) for (const f of [0.08, 0.3, 0.52, 0.74, 0.95]) ts.push(x.t0 + d * f); else for (const f of [0.12, 0.55, 0.92]) ts.push(x.t0 + d * f); }
  }
  for (const t of ts) { await p.evaluate(t => window.__seek(t), t); await p.waitForTimeout(250); await p.evaluate(t => window.__seek(t), t); await p.screenshot({ path: `${out}/t${t.toFixed(1).padStart(6, '0')}.jpg`, quality: 78 }); }
  console.log('shots', ts.length);
  await b.close();
})();
