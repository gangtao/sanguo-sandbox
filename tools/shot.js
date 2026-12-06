// 截图自查：node tools/shot.js 秒数 [秒数...]；输出 out/t<秒>.jpg
// three.js 走 CDN，本地截图时把 CDN 请求转到本地 vendor 目录
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const VENDOR = process.env.THREE_DIR || '/home/user/sandbox/three';
const URL = process.env.URL || "http://127.0.0.1:8766/" + (process.env.APP || "play") + "/index.html";
const EXTRA = process.env.Q || '';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: +(process.env.W || 1280), height: +(process.env.H || 720) } });
  p.on('console', m => m.type() === 'error' && console.log('console:', m.text()));
  p.on('pageerror', e => console.log('pageerror:', e.message));
  await p.route('https://cdn.jsdelivr.net/npm/three@0.170.0/**', r => {
    const rel = r.request().url().split('three@0.170.0/')[1];
    r.fulfill({ path: path.join(VENDOR, rel), contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' } });
  });
  await p.goto(URL + '?shot=1' + EXTRA, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__info, null, { timeout: 300000 });
  const info = await p.evaluate(() => window.__info);
  if (info.vg) console.log(info.vg.join(' ; ')); console.log('total', info.TOTAL.toFixed(0), 's;', info.acts.map(a => `${a.id}@${a.start.toFixed(0)}`).join(' '));
  fs.mkdirSync('out', { recursive: true });
  const ts = process.argv.slice(2).map(Number);
  for (const t of ts) {
    await p.evaluate(t => window.__seek(t), t); await p.waitForTimeout(300);
    await p.evaluate(t => window.__seek(t), t);
    await p.screenshot({ path: `out/t${t}.jpg`, quality: 80 });
    console.log('shot', t);
  }
  await b.close();
})();
