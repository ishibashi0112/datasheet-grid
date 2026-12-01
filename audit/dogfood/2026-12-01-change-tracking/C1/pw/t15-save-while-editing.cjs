const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  await L.setMode(page, 'ok', 400);
  await L.typeInto(page, 'P-00002', 'stock', '1');
  // 編集中のまま保存ボタンを押す
  await L.clickCell(page, 'P-00003', 'price');
  await page.keyboard.type('5');
  await page.waitForTimeout(100);
  log('editor open', await page.locator('.ssg-cell-editor').count());
  await page.locator('[data-testid=save]').click();
  await page.waitForTimeout(800);
  const req = await page.evaluate(() => window.__server.requestLog.map((r) => r.map((x) => [x.id, x.columnKeys])));
  log('requests', JSON.stringify(req));
  await L.checkMarks(page, 'after save with open editor');
  // select search エディタを開いたまま保存
  await L.typeInto(page, 'P-00004', 'stock', '2');
  await L.clickCell(page, 'P-00005', 'supplierId');
  await page.keyboard.type('Acme'); await page.waitForTimeout(300);
  await page.locator('[data-testid=save]').click();
  await page.waitForTimeout(800);
  log('requests2', JSON.stringify(await page.evaluate(() => window.__server.requestLog.map((r) => r.map((x) => [x.id, x.columnKeys])))));
  await L.checkMarks(page, 'after save with open search editor');
  log('P-00005 supplier', await L.cellText(page, 'P-00005', 'supplierId'));
  // 編集中に Ctrl+S? (アプリは割り当てていない)
  await browser.close();
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
})();
