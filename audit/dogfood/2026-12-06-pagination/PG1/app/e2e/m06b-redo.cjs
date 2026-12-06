// やり直し(Ctrl+Y)が直したセルへ戻るか。?pg=1 はページ送り、無しは同じ距離へスクロールして比べる
const { chromium } = require('playwright');
const url = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.goto(url);
  await page.waitForSelector('[data-row-key="R001"]');
  const P = () => page.evaluate(() => { const g = window.grid.current; const vis = (() => { const e = document.querySelector('[data-row-key="R121"] [data-ssg-col-key="memo"]'); if (!e) return false; const b = e.getBoundingClientRect(); return document.elementFromPoint(b.x + 5, b.y + 5)?.closest('[data-row-key]')?.getAttribute('data-row-key') === 'R121'; })(); return `page=${g.getPageInfo?.()?.page ?? '-'} sel=${g.getSelection()?.range?.start?.row} R121visible=${vis}`; });
  const away = () => page.evaluate(() => { const g = window.grid.current; if (g.getPageInfo?.()) g.setPage(4); g.selectCell(210, 1, { scrollIntoView: true }); g.focus(); });
  await page.evaluate(() => { const g = window.grid.current; g.selectCell(120, 3, { scrollIntoView: true }); g.focus(); });
  await page.waitForTimeout(200);
  await page.keyboard.type('E'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  console.log('edit  ', await P());
  await away(); await page.waitForTimeout(300);
  console.log('away  ', await P());
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  console.log('undo  ', await P(), JSON.stringify(await page.evaluate(() => window.getRows()[120].memo)));
  await away(); await page.waitForTimeout(300);
  await page.keyboard.press('Control+y'); await page.waitForTimeout(400);
  console.log('redo  ', await P(), JSON.stringify(await page.evaluate(() => window.getRows()[120].memo)));
  await browser.close();
})();
