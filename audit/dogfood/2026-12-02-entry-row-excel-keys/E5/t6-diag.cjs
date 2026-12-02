// Solid の開発時の診断がどの操作で出るか
const { open, rowsLen } = require('./lib.cjs');
const q = process.argv[2] || '?rows=50';
(async () => {
  const { browser, page, logs } = await open(q);
  let seen = 0;
  const mark = (label) => { const fresh = logs.slice(seen); seen = logs.length; console.log(`## ${label}: ${fresh.length ? fresh.map((l) => l.split('\n')[0].slice(0, 160)).join(' || ') : '(なし)'}`); };
  mark('load');
  await page.click('#btn-add'); await page.waitForTimeout(100); mark('focusNewRow');
  await page.keyboard.type('n'); await page.waitForTimeout(100); mark('type first char (createRow + editor)');
  await page.keyboard.type('-001'); await page.waitForTimeout(100); mark('type more');
  await page.keyboard.press('Tab'); await page.waitForTimeout(100); mark('Tab (draft)');
  await page.keyboard.press('Enter'); await page.keyboard.insertText('品名'); await page.waitForTimeout(100); mark('edit name');
  await page.keyboard.press('Enter'); await page.waitForTimeout(200); mark('Enter -> row');
  await page.keyboard.type('x'); await page.waitForTimeout(100); mark('type in next input row');
  await page.keyboard.press('Escape'); await page.waitForTimeout(100); mark('Escape editor');
  await page.keyboard.press('Escape'); await page.waitForTimeout(100); mark('Escape draft');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200); mark('undo');
  await page.keyboard.press('Control+y'); await page.waitForTimeout(200); mark('redo');
  await page.evaluate(() => { const g = window.__e5.grid(); g.applyRows(window.__e5.rows().slice(1)); }); await page.waitForTimeout(200); mark('applyRows remove');
  await page.evaluate(() => window.__e5.grid().revertChanges()); await page.waitForTimeout(200); mark('revertChanges');
  await page.click('#toggle-new-row'); await page.waitForTimeout(200); mark('newRow off');
  await page.click('#toggle-new-row'); await page.waitForTimeout(200); mark('newRow on');
  await page.click('.ssg-body-row[data-row-key="L-000003"] [data-ssg-col-key=qty]'); await page.keyboard.type('9'); await page.keyboard.press('Enter'); await page.waitForTimeout(200); mark('edit data cell');
  await page.click('#btn-add'); await page.keyboard.type('p'); await page.keyboard.press('Tab'); await page.waitForTimeout(100); mark('new draft');
  await page.click('.ssg-body-row[data-row-key="L-000003"] [data-ssg-col-key=name]'); await page.waitForTimeout(200); mark('click other row -> row');
  console.log('rows', await rowsLen(page));
  await browser.close();
})();
