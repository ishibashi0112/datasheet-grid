const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto('http://localhost:5785/' + (process.argv[2] || ''));
  await page.waitForFunction(() => window.__mn5 && window.__mn5.log.some((e) => e.kind === 'loaded'), null, { timeout: 20000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/smoke.png' });
  const html = await page.evaluate(() => {
    const row = document.querySelector('[data-row-key]');
    return row ? row.outerHTML.slice(0, 3000) : document.body.innerHTML.slice(0, 3000);
  });
  console.log(html);
  console.log(logs.join('\n'));
  await browser.close();
})();
