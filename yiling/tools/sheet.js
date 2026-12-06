// 逐拍截图拼联系表：node yiling/tools/sheet.js [act...]；每拍开头、中段、结尾三张，戏台每拍五张。输出 out/sheet-<act>-<n>.jpg
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const VENDOR = process.env.THREE_DIR || '/home/user/sandbox/three', URL = process.env.URL || 'http://127.0.0.1:8766/yiling/index.html';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const W = +(process.env.W || 1280), H = +(process.env.H || 720);
  const p = await b.newPage({ viewport: { width: W, height: H } });
  p.on('console', m => m.type() === 'error' && console.log('console:', m.text())); p.on('pageerror', e => console.log('pageerror:', e.message));
  await p.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', r => r.fulfill({ path: path.join(VENDOR, r.request().url().split('three@0.170.0/')[1]), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await p.goto(URL + '?shot=1', { waitUntil: 'load' }); await p.waitForFunction(() => window.__info, null, { timeout: 300000 });
  const info = await p.evaluate(() => window.__info), want = process.argv.slice(2);
  fs.mkdirSync('out/frames', { recursive: true }); const list = [];
  for (const bt of info.beats) {
    if (want.length && !want.includes(bt.a)) continue;
    const fr = bt.vg ? [0.04, 0.27, 0.5, 0.73, 0.96] : [0.06, 0.5, 0.96];
    for (const f of fr) { const t = bt.t0 + (bt.t1 - bt.t0) * f; await p.evaluate(t => window.__seek(t), t); await p.waitForTimeout(120); await p.evaluate(t => window.__seek(t), t);
      const fn = `out/frames/${bt.a}-${bt.i}-${Math.round(f * 100)}.jpg`; await p.screenshot({ path: fn, quality: 78 }); list.push({ fn, a: bt.a, i: bt.i, t: t.toFixed(0) }); }
  }
  fs.writeFileSync('out/frames/list.json', JSON.stringify(list)); console.log('frames', list.length, 'total', info.TOTAL.toFixed(0));
  await b.close();
})();
