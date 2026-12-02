const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await page.goto('http://localhost:3633/wbs', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-tree-cell');
  await page.waitForTimeout(500);
  const html = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('[data-row-key]')].slice(0, 6);
    return rows.map((r) => r.outerHTML.slice(0, 1800)).join('\n\n');
  });
  console.log(html);
  const tg = await page.evaluate(() => document.querySelector('[role=treegrid]')?.outerHTML.slice(0, 600));
  console.log('\nTREEGRID:', tg);
  await browser.close();
})();
