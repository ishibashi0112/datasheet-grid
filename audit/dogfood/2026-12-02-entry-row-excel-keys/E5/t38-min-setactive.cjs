const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch(); const page = await browser.newPage();
  await page.goto('http://127.0.0.1:5645/min.html'); await page.waitForSelector('.ssg-body-row--new');
  await page.click('.ssg-body-row--new [data-ssg-col-key=name]'); await page.waitForTimeout(100);
  const r = await page.evaluate(async () => { const g = window.__grid; const before = g.getActiveCell(); g.setActiveCell({ row: 0, col: 0 }); await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); const a = g.getActiveCell(); g.selectCell(0, 0); await new Promise((res) => requestAnimationFrame(res)); return { before, afterSetActiveCell: a, afterSelectCell: g.getActiveCell() }; });
  console.log(JSON.stringify(r));
  await browser.close();
})();
