// 入力行で最後のセルを打っている途中に「保存」を押す(よくある流れ)
const { open, changes, rowsLen, lastRows } = require('./lib.cjs');
const q = process.argv[2] || '';
(async () => {
  const { browser, page, logs } = await open(q);
  const log = (...a) => console.log(a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)).join(' '));
  await page.selectOption('#fail-mode', 'never');
  const st = () => page.evaluate(() => document.querySelector('.ssg-body-row--new[data-pane=left]')?.getAttribute('data-ssg-new-row'));
  // 既存の行を 1 つ直す(保存ボタンを有効にする)
  await page.dblclick('.ssg-body-row[data-row-key="L-000002"] [data-ssg-col-key="qty"]');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('40');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  // 入力行に 1 行打つ。最後の数量を打った所で保存を押す
  await page.click('#btn-add');
  await page.keyboard.type('prt-7777');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter'); // 品名の編集を始める
  await page.keyboard.insertText('追加の部品');
  await page.keyboard.press('Tab');
  await page.keyboard.type('5');
  log('before save: state', await st(), 'rows', await rowsLen(page), 'save disabled', await page.isDisabled('#btn-save'));
  await page.click('#btn-save');
  await page.waitForTimeout(1500);
  log('after save: state', await st(), 'rows', await rowsLen(page), 'message', await page.textContent('#message'));
  log('server log', await page.evaluate(() => window.__e5.server.log));
  log('server has prt-7777?', await page.evaluate(() => window.__e5.server.snapshot().some((r) => r.code.toUpperCase() === 'PRT-7777')));
  const c = await changes(page);
  log('changes after', { addedCount: c.addedCount, rowCount: c.rowCount });
  log('status', await page.textContent('#status'));
  await page.screenshot({ path: 'shots/t3-after-save.png' });
  console.log(logs.join('\n'));
  await browser.close();
})();
