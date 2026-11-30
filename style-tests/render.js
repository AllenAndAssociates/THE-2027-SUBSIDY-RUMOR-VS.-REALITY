// usage: node render.js <scene> <seconds> [fps] [--still t1,t2,...]
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');

const [scene, secs, fpsArg] = process.argv.slice(2);
const fps = Number(fpsArg || 30);
const stillIdx = process.argv.indexOf('--still');
const stills = stillIdx > 0 ? process.argv[stillIdx + 1].split(',').map(Number) : null;
const root = __dirname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2' };

const server = http.createServer((req, res) => {
  const p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': types[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const port = server.address().port;
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', m => console.log('[page]', m.text()));
  page.on('pageerror', e => console.log('[pageerror]', e.message));
  await page.goto(`http://localhost:${port}/page.html?scene=${scene}`);
  await page.waitForFunction('window.ready === true', null, { timeout: 120000 });
  const stage = await page.$('#stage');
  const outDir = path.join(root, 'frames', scene);
  fs.mkdirSync(outDir, { recursive: true });
  const times = stills || Array.from({ length: Math.round(Number(secs) * fps) }, (_, i) => i / fps);
  const t0 = Date.now();
  for (let i = 0; i < times.length; i++) {
    await page.evaluate(t => window.renderAt(t), times[i]);
    const file = stills ? path.join(root, 'frames', `${scene}_still_${times[i]}.jpg`) : path.join(outDir, String(i).padStart(5, '0') + '.jpg');
    await stage.screenshot({ path: file, type: 'jpeg', quality: 92 });
    if (i % 60 === 0) console.log(scene, i, '/', times.length, ((Date.now() - t0) / (i + 1)).toFixed(0) + 'ms/frame');
  }
  await browser.close(); server.close();
  console.log('done', scene, times.length, 'frames');
})();
