const { chromium } = require('playwright'); const path=require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', r => { const rel = r.request().url().split('three@0.170.0/')[1]; r.fulfill({ path: path.join('/home/user/sandbox/three', rel), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }); });
  await p.goto('http://127.0.0.1:8766/play/index.html?shot=1', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__info, null, { timeout: 300000 });
  console.log(JSON.stringify(await p.evaluate(() => [window.__shots(360, 372), window.__army("guandu","yl4",350)])));
  for (const t of process.argv.slice(2).map(Number)) { await p.evaluate(t => window.__seek(t), t); console.log(t, JSON.stringify(await p.evaluate(() => [window.__dbg(), window.__ray()]))); }
  await b.close();
})();
