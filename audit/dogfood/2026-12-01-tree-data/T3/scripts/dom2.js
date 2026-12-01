const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await page.goto('http://localhost:3633/wbs', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-tree-cell');
  await page.waitForTimeout(500);
  const html = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-pane=center][data-row-key]')].slice(0, 3);
    return rows.map((r) => r.outerHTML.slice(0, 3500)).join('\n\n');
  });
  console.log(html);
  await browser.close();
})();
