const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.evaluate(() => window.__app.grid().focusNewRow()); await page.waitForTimeout(300);
  const tsv = ['2026/12/01\t佐藤 陽菜\t出勤\t9:00\t18:00\t1:00\t\t2026/12/02 9:30\t早番', '2026/12/01\t鈴木 湊\t在宅\t9:30 AM\t6:30 PM\t0:45\t\t2026/12/02 10:00\t', '2026/12/02\t高橋 凛\t休日\t\t\t\t\t\t'].join('\n');
  await page.evaluate((t) => navigator.clipboard.writeText(t), tsv);
  const n0 = await page.evaluate(() => window.__app.rowsChangeLog.length);
  await page.keyboard.press('Control+v'); await page.waitForTimeout(400);
  const n1 = await page.evaluate(() => window.__app.rowsChangeLog.length);
  console.log('onRowsChange calls:', n1 - n0);
  console.log(JSON.stringify(await page.evaluate(() => window.__app.rows().slice(-3).map(({ id, ...r }) => r)), null, 0));
  console.log('added', await page.evaluate(() => window.__app.grid().getChanges().addedCount));
  console.log(logs.filter(l => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
