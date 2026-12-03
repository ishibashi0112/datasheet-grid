const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 800 } });
  await page.goto('http://localhost:5656/#v2-group-tags');
  await page.waitForSelector('.ssg-body-cell');
  const r = await page.evaluate(() => {
    const rows = window.__rows;
    const pick = (codes) => rows.filter((r) => codes.includes(r.code)).map((r) => [r.code, r.tags]);
    const groups = window.__grid.getGroupRows ? window.__grid.getGroupRows().slice(0, 6) : null;
    return { pick: pick(['WO-00001', 'WO-00068', 'WO-00002', 'WO-00136', 'WO-00289', 'WO-00294']), groups };
  });
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
