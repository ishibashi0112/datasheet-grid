const { chromium } = require('playwright');
const SHOTS = '../../shots';
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1500, height: 800 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const msgs = [];
  page.on('console', (m) => { if (!/\[vite\]|DevTools/.test(m.text())) msgs.push(`[${m.type()}] ${m.text()}`) });
  page.on('pageerror', (e) => msgs.push(`[pageerror] ${e.message}`));
  for (const view of ['v2-orders', 'v2-ssrm', 'v2-tree', 'v2-group', 'v2-group-tags', 'v2-label']) {
    msgs.push(`--- ${view}`);
    await page.goto(`http://localhost:5656/#${view}`);
    await page.waitForSelector('.ssg-body-cell');
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${SHOTS}/v2-smoke-${view}.png` });
  }
  console.log(msgs.join('\n'));
  await browser.close();
})();
