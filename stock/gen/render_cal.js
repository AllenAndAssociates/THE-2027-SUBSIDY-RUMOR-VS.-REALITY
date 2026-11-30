// node render_cal.js <a|b> <seconds> -> cal_<v>.mp4 (1920x1080, 30fps)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const [v, secs] = process.argv.slice(2);
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto('file://' + path.join(__dirname, 'cal.html') + '?v=' + v);
  await page.waitForFunction('window.ready === true');
  const out = path.join(__dirname, `cal_${v}.mp4`);
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', '-pix_fmt', 'yuv420p', out]);
  const n = Math.round(Number(secs) * 30);
  for (let i = 0; i < n; i++) {
    await page.evaluate(t => window.renderAt(t), i / 30);
    const buf = await page.screenshot({ type: 'jpeg', quality: 94 });
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  await new Promise(r => ff.on('close', r));
  await browser.close();
  console.log('wrote', out);
})();
