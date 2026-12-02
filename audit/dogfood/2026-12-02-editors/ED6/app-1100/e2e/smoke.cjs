const { chromium } = require('playwright');
const SHOTS = process.env.SHOTS || '../../shots';
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const msgs = [];
  page.on('console', (m) => msgs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => msgs.push(`[pageerror] ${e.message}`));
  for (const view of ['orders', 'ssrm', 'tree', 'group', 'label']) {
    await page.goto(`http://localhost:5656/#${view}`);
    await page.waitForSelector('.ssg-body-cell');
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${SHOTS}/smoke-${process.env.TAG || 'x'}-${view}.png` });
  }
  console.log(msgs.join('\n'));
  await browser.close();
})();
