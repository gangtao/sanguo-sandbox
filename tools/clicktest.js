// 点击自查：node tools/clicktest.js 秒数 → out/click-a.jpg（点击前）、click-b.jpg（点地名后）、click-c.jpg（点部队后）
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  p.on('console', m => console.log('C:', m.text()));
  p.on('pageerror', e => console.log('pageerror:', e.message));
  await p.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', r => r.fulfill({ path: path.join('/home/user/sandbox/three', r.request().url().split('three@0.170.0/')[1]), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await p.goto('http://127.0.0.1:8766/play/index.html?shot=1&t=' + process.argv[2]);
  await p.waitForFunction(() => window.__info, null, { timeout: 300000 }); await p.waitForTimeout(3000);
  await p.screenshot({ path: 'out/click-a.jpg', quality: 75 });
  const r = await p.evaluate(() => window.__rects());
  console.log(JSON.stringify(r).slice(0, 600));
  const g = r.ground.find(x => x.n === process.argv[3]) || r.ground[0];
  console.log(JSON.stringify(await p.evaluate(() => window.__dbg()))); await p.mouse.click((g.r[0] + g.r[2]) / 2, (g.r[1] + g.r[3]) / 2); for (let i = 0; i < 12; i++) { await p.evaluate(() => window.__seek(+new URLSearchParams(location.search).get('t'))); await p.waitForTimeout(200); } 
  await p.screenshot({ path: 'out/click-b.jpg', quality: 75 });
  console.log(JSON.stringify(await p.evaluate(() => window.__focus())));
  const r2 = await p.evaluate(() => window.__rects());
  if (r2.chips.length) { const c = r2.chips[0]; await p.mouse.click(c.r[0] + 5, c.r[1] + 5); for (let i = 0; i < 12; i++) { await p.evaluate(() => window.__seek(+new URLSearchParams(location.search).get('t'))); await p.waitForTimeout(200); } await p.screenshot({ path: 'out/click-c.jpg', quality: 75 }); console.log('chip', c.n); }
  await b.close();
})();
