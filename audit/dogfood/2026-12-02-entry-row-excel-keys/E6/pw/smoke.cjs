const { chromium } = require('playwright');
const out = process.argv[2] || 'smoke';
const base = process.argv[3] || 'http://localhost:5646/';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1 });
  const msgs = [];
  page.on('console', (m) => msgs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => msgs.push(`[pageerror] ${e.message}`));
  for (const p of ['orders', 'tree', 'group', 'label', 'ssrm']) {
    await page.goto(base + '#' + p);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `${__dirname}/../shots/${out}-${p}.png` });
  }
  console.log(msgs.join('\n'));
  await browser.close();
})();
