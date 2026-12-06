const L = require('./lib.cjs');
const { chromium } = require('playwright');
(async () => {
  // loading の骨組み
  const browser0 = await chromium.launch();
  const p0 = await (await browser0.newContext({ viewport: { width: 1200, height: 800 } })).newPage();
  await p0.goto(L.BASE);
  await p0.waitForTimeout(250);
  await p0.screenshot({ path: __dirname + '/shots/16_loading.png', clip: { x: 0, y: 100, width: 1100, height: 400 } });
  console.log('loading spanned cells', await p0.evaluate(() => document.querySelectorAll('.invoice-grid .ssg-body-cell--spanned').length));
  await browser0.close();

  const { browser, page, logs } = await L.open();
  // 合計行
  const total = await page.evaluate(() => ({ dom: [...document.querySelectorAll('.invoice-grid .ssg-total-cell')].map((c) => c.textContent).filter(Boolean), sum: window.__app.rows().filter((r) => r.kind === 'line').reduce((s, r) => s + (r.qty ?? 0) * (r.unitPrice ?? 0), 0) }));
  console.log('total row', total);
  // CSV
  const csv = await page.evaluate(() => window.__app.grid().exportCsv().split('\r\n').slice(0, 5));
  console.log('csv head', csv);
  // 並べ替え(金額の降順)の後に数量を直す
  await page.evaluate(() => window.__app.grid().applyState({ sort: [{ columnKey: 'amount', direction: 'desc' }] }));
  await page.waitForTimeout(400);
  const target = await page.evaluate(() => { const g = window.__app.grid(); return [0, 1, 2, 3].map((i) => g.getRowKey(i)); });
  console.log('sorted top keys', target);
  // 一番上の明細の行(小計の行でない)の数量を直す
  const lineKey = await page.evaluate((keys) => keys.find((k) => !k.endsWith('-S')), target);
  let c = await L.showCell(page, lineKey, 'qty', 'start');
  await page.mouse.click(c.x + 10, c.y + 10);
  await L.clearLog(page);
  await page.keyboard.type('3');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  console.log('edit qty after sort ->', JSON.stringify((await L.lastLog(page)).calls), 'expected', lineKey);
  // 並べ替えたまま、取引先の結合(同じ値が隣り合う所)を直す
  const sortedSpans = await page.evaluate(() => [...document.querySelectorAll('.invoice-grid [data-ssg-col-key="customer"].ssg-body-cell--spanned')].map((el) => `${el.closest('[data-row-key]').getAttribute('data-row-key')}x${el.getAttribute('aria-rowspan')}`));
  console.log('customer merges after sort by amount', sortedSpans.slice(0, 8));
  await page.evaluate(() => window.__app.grid().applyState({ sort: [] }));
  await page.waitForTimeout(300);
  // 絞り込み(品目 P-006)のまま結合した取引先を直す
  await page.locator('.invoice-grid input[placeholder="グローバルフィルター"]').fill('P-006');
  await page.waitForTimeout(800);
  const vis = await page.evaluate(() => window.__app.grid().getExportData({ includeRowKeys: true, includeCellSpans: true }));
  console.log('filtered rows', vis.rowKeys, 'spans', JSON.stringify(vis.cellSpans));
  c = await L.showCell(page, 'INV-2026-0002-4', 'customer', 'start');
  console.log('filtered customer cell', c);
  await page.mouse.click(c.x + 30, c.y + 10);
  await L.clearLog(page);
  await page.keyboard.type('C-05'); await page.waitForTimeout(350); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  console.log('edit merged customer while filtered ->', JSON.stringify((await L.lastLog(page)).calls));
  await page.locator('.invoice-grid input[placeholder="グローバルフィルター"]').fill('');
  await page.waitForTimeout(800);
  console.log('   INV-2 after clearing filter', await L.rowsOf(page, 'INV-2026-0002'));
  // ページ送りの境(INV-9 が 1 ページ目と 2 ページ目にまたがる)
  await page.getByLabel('ページ送り').check();
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__app.grid().setPage(1));
  await page.waitForTimeout(400);
  await page.screenshot({ path: __dirname + '/shots/16_page2.png', clip: { x: 0, y: 100, width: 1100, height: 300 } });
  const p2 = await page.evaluate(() => [...document.querySelectorAll('.invoice-grid .ssg-body-cell--spanned')].slice(0, 4).map((el) => `${el.closest('[data-row-key]').getAttribute('data-row-key')}:${el.getAttribute('data-ssg-col-key')}x${el.getAttribute('aria-rowspan') || el.getAttribute('aria-colspan')}`));
  console.log('page 2 first spans', p2);
  // ページ 1 の最後の結合を押して ↓
  await page.evaluate(() => window.__app.grid().setPage(0));
  await page.waitForTimeout(300);
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
