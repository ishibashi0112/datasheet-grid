const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.goto('http://localhost:5681/min.html?pg=1');
  await page.waitForSelector('[data-row-key="R001"]');
  const P = () => page.evaluate(() => { const g = window.grid.current; return `page=${g.getPageInfo().page} sel=${g.getSelection()?.range?.start?.row}`; });
  await page.evaluate(() => { const g = window.grid.current; g.selectCell(120, 3); g.focus(); });
  await page.waitForTimeout(200);
  await page.keyboard.type('E'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  console.log('edit R121 memo', await P());
  await page.evaluate(() => { const g = window.grid.current; g.setPage(4); g.focus(); }); await page.waitForTimeout(200);
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log('undo from page 4', await P(), await page.evaluate(() => window.getRows()[120].memo));
  await page.evaluate(() => { const g = window.grid.current; g.setPage(4); g.focus(); }); await page.waitForTimeout(200);
  await page.keyboard.press('Control+y'); await page.waitForTimeout(300);
  console.log('redo from page 4', await P(), await page.evaluate(() => window.getRows()[120].memo));
  // 並べ替えで行が動く場合
  await page.evaluate(() => { const g = window.grid.current; g.applyState({ sort: [{ columnKey: 'qty', direction: 'asc' }] }); }); await page.waitForTimeout(200);
  await page.evaluate(() => { const g = window.grid.current; g.selectCell(60, 2); g.focus(); }); await page.waitForTimeout(200);
  await page.keyboard.type('9999'); await page.keyboard.press('Escape'); 
  await page.keyboard.press('Tab'); await page.waitForTimeout(200);
  console.log('edit qty R061 -> 9999 (Tab)', await P(), 'R061 at', await page.evaluate(() => window.grid.current.getViewRowIndex('R061')), await page.evaluate(() => window.getRows()[60].qty));
  await browser.close();
})();
