// 逐拍截图自查：node chibi/tools/review.js [act...]；每拍开头、中段、结尾三张（戏台五张），按段拼成联系表 out/sheet-<act>.jpg
// 需要本地服务 python3 -m http.server 8766（仓库根目录），three.js 本地副本用 THREE_DIR 指定
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const VENDOR = process.env.THREE_DIR || '/home/user/vendor/three';
const URL = process.env.URL || 'http://127.0.0.1:8766/chibi/index.html';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const W = +(process.env.W || 1280), H = +(process.env.H || 720);
  const p = await b.newPage({ viewport: { width: W, height: H } });
  p.on('console', m => m.type() === 'error' && console.log('console:', m.text()));
  p.on('pageerror', e => console.log('pageerror:', e.message));
  await p.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', r => r.fulfill({ path: path.join(VENDOR, r.request().url().split('three@0.170.0/')[1]), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await p.goto(URL + '?shot=1', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__info, null, { timeout: 300000 });
  const info = await p.evaluate(() => window.__info);
  const want = process.argv.slice(2), dir = process.env.OUT || 'out/review'; fs.mkdirSync(dir, { recursive: true });
  const list = [];
  for (const bt of info.beats) {
    if (want.length && !want.includes(bt.a) && !want.includes(bt.a + ':' + bt.i)) continue;
    const n = bt.vg ? 5 : 3, d = bt.t1 - bt.t0;
    for (let k = 0; k < n; k++) { const t = +(bt.t0 + 0.6 + (d - 1.2) * k / (n - 1)).toFixed(1); list.push({ t, name: `${bt.a}-${String(bt.i).padStart(2, '0')}-${k}` }); }
  }
  for (const s of list) {
    await p.evaluate(t => window.__seek(t), s.t); await p.waitForTimeout(120); await p.evaluate(t => window.__seek(t), s.t);
    await p.screenshot({ path: `${dir}/${s.name}.jpg`, quality: 78 });
  }
  console.log('shots', list.length, 'total', info.TOTAL.toFixed(0));
  await b.close();
})();
