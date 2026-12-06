const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage();
  p.on('pageerror', e => console.log('pageerror:', e.message));
  await p.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', r => r.fulfill({ path: path.join('/home/user/sandbox/three', r.request().url().split('three@0.170.0/')[1]), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } }));
  await p.goto('http://127.0.0.1:8766/play/index.html?shot=1'); await p.waitForFunction(() => window.__info, null, { timeout: 300000 });
  const i = await p.evaluate(() => window.__info); console.log(i.beats.filter(x => /standoff|wuchao|collapse|baima_relief:30|yanjin:46/.test(x)).join(' ')); await b.close(); })();
