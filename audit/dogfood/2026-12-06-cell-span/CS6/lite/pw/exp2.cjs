const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 760 }, permissions: ['clipboard-read', 'clipboard-write'] });
  await page.goto(`http://127.0.0.1:${process.argv[2] || 5766}/?export`);
  await page.waitForTimeout(800);
  const r = await page.evaluate(() => { const d = window.__grid.getExportData({ includeRowKeys: true }); const i = d.rowKeys.indexOf('s14'); return { s14: d.rows[i], s1time: d.rows[0][2] }; });
  console.log(JSON.stringify(r));
  await browser.close();
})();
