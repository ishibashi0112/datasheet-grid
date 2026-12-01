const { chromium } = require('playwright');
const zlib = require('zlib');
(async () => {
  const label = process.argv[2] || 'run';
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const scripts = [];
  page.on('response', async (r) => {
    if (r.request().resourceType() === 'script' || r.url().endsWith('.js')) {
      try { const b = await r.body(); scripts.push({ url: r.url(), raw: b.length, gz: zlib.gzipSync(b, { level: 9 }).length, hasSsg: b.toString().includes('ssg-') }); } catch {}
    }
  });
  await page.goto('http://localhost:3623/employees', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(3000); // 遅延読み込みのポップアップの先読みも含めて待つ
  const total = scripts.reduce((a, s) => a + s.gz, 0);
  const grid = scripts.filter((s) => s.hasSsg).reduce((a, s) => a + s.gz, 0);
  console.log(JSON.stringify({ label, n: scripts.length, totalGzKB: +(total / 1024).toFixed(2), gridChunksGzKB: +(grid / 1024).toFixed(2), chunks: scripts.map((s) => [s.url.split('/').pop(), +(s.gz / 1024).toFixed(2), s.hasSsg]) }));
  await browser.close();
})();
