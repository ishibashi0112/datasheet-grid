const { chromium } = require('playwright');
const zlib = require('zlib');
(async () => {
  const browser = await chromium.launch();
  for (const path of ['/', '/warn', '/', '/warn']) {
    const page = await browser.newPage();
    const scripts = new Map();
    let phase = 'initial';
    page.on('response', async (r) => {
      if (r.request().resourceType() !== 'script') return;
      const url = r.url();
      try { const body = await r.body(); scripts.set(url, { size: zlib.gzipSync(body, { level: 9 }).length, phase }); } catch {}
    });
    await page.goto('http://localhost:3642' + path, { waitUntil: 'load' });
    await page.waitForSelector('.ssg-root');
    phase = 'later';
    await page.waitForTimeout(2500);
    const init = [...scripts.values()].filter((s) => s.phase === 'initial').reduce((a, s) => a + s.size, 0);
    const later = [...scripts.values()].filter((s) => s.phase === 'later').reduce((a, s) => a + s.size, 0);
    console.log(path.padEnd(6), 'initial JS gz', (init / 1024).toFixed(1), 'KB in', [...scripts.values()].filter((s) => s.phase === 'initial').length, 'files; loaded later (idle preload)', (later / 1024).toFixed(1), 'KB');
    await page.close();
  }
  await browser.close();
})();
