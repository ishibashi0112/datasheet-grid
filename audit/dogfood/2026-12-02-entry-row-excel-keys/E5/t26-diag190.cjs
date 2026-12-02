// 1.9.0 と候補で、新しい 3 つを使わない操作の Solid の診断を比べる
const { open } = require('./lib.cjs');
const { cell } = require('./flowlib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '?rows=50');
  let seen = 0;
  const mark = (label) => { const f = logs.slice(seen); seen = logs.length; console.log(`## ${label}: ${f.length ? f.map((l) => (l.match(/\[([A-Z_]+)\][^"]*"?([\w]*)"?/) || [l.slice(0, 80)]).slice(0, 3).join(' ')).join(' || ') : '(なし)'}`); };
  await (await cell(page, 'L-000002', 'qty')).click(); await page.keyboard.type('9'); await page.keyboard.press('Enter'); await page.waitForTimeout(150); mark('edit');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(150); mark('undo edit');
  await page.keyboard.press('Control+y'); await page.waitForTimeout(150); mark('redo edit');
  await page.evaluate(() => window.__e5.grid().scrollToBottom()); await page.waitForTimeout(150);
  await page.click('.ssg-body-row[data-pane=center][data-row-key="L-000049"] [data-ssg-col-key=name]');
  await page.evaluate(() => navigator.clipboard.writeText('a\nb\nc')); await page.keyboard.press('Control+v'); await page.waitForTimeout(200); mark('paste beyond end (createRow)');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200); mark('undo paste beyond end');
  await page.click('.ssg-body-row[data-pane=left][data-row-key="L-000048"] .ssg-row-checkbox'); await page.waitForTimeout(100); mark('check row');
  await page.click('#btn-remove'); await page.waitForTimeout(200); mark('remove selected (applyRows)');
  await page.click('.ssg-body-row[data-pane=center][data-row-key="L-000045"] [data-ssg-col-key=name]');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200); mark('undo remove');
  await browser.close();
})();
