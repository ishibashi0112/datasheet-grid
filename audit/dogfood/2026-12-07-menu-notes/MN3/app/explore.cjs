const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 820 } });
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto('http://localhost:5783/?rows=2000');
  await page.waitForTimeout(4000);
  const info = await page.evaluate(() => {
    const c = document.querySelector('[role="gridcell"]');
    return { outer: c ? c.outerHTML.slice(0, 800) : null, n: document.querySelectorAll('[role="gridcell"]').length };
  });
  console.log(JSON.stringify(info, null, 1));
  await page.screenshot({ path: 'shots/explore.png' });
  console.log(logs.join('\n'));
  await browser.close();
})();
