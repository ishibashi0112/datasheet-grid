// 保存の流れ: 失敗 → 印が残る / 保存を待つ間に同じセル・別のセルを直す → 成功後に残るか / 元に戻すと
const L = require('./lib.cjs');
const { launch, cell, mod, checkMarks, rowsCount, waitRowsCommit, installProbe } = L;
(async () => {
  const { browser, page, logs } = await launch(`http://localhost:5626/?track=1`);
  await installProbe(page);
  const log = (...a) => console.log(...a);
  const edit = async (k, col, v) => { await cell(page, k, col).click(); await page.keyboard.type(String(v)); await page.keyboard.press('Enter'); await page.waitForTimeout(150); };
  await edit(1000001, 'qty', 11); await edit(1000002, 'qty', 22); await edit(1000003, 'price', 3330);
  log('before save', JSON.stringify(await checkMarks(page)));
  // 1. 失敗
  await page.evaluate(() => { window.__c6.server.forceFail = true; window.__c6.lastSave = undefined; });
  await page.getByTestId('save').click();
  await page.waitForFunction(() => window.__c6.lastSave, null, { timeout: 30000 });
  log('fail:', await page.getByTestId('toast').textContent(), JSON.stringify(await checkMarks(page)));
  // 2. 成功(保存を待つ間に同じセル 1000001 qty と別のセル 1000004 qty を直す、1000002 qty を元に戻す(Ctrl+Z ではなく元の値を打つ))
  await page.evaluate(() => { window.__c6.server.forceFail = false; window.__c6.server.failRate = 0; window.__c6.lastSave = undefined; });
  const orig2 = await page.evaluate(() => window.__c6.grid.getChanges().rows.find((r) => r.rowKey === 1000002).original.qty);
  await page.getByTestId('save').click();
  await page.waitForTimeout(50);
  log('saving button', await page.getByTestId('save').textContent());
  await edit(1000001, 'qty', 111);
  await edit(1000004, 'qty', 44);
  await edit(1000002, 'qty', orig2);
  log('during save', JSON.stringify(await checkMarks(page)));
  await page.waitForFunction(() => window.__c6.lastSave, null, { timeout: 30000 });
  await page.waitForTimeout(200);
  const after = await page.evaluate(() => window.__c6.grid.getChanges().rows.map((r) => ({ k: r.rowKey, c: r.columnKeys, now: r.columnKeys.map((k) => r.row[k]), saved: r.columnKeys.map((k) => r.original[k]) })));
  log('after save', JSON.stringify(after), JSON.stringify(await checkMarks(page)));
  // 期待: 1000001 qty (保存済み 11 → 今 111)、1000004 qty(元 → 44)、1000002 qty(保存済み 22 → 今 元の値)
  // 3. 保存済みの後に Ctrl+Z
  await cell(page, 1000010, 'qty').click();
  let c = await rowsCount(page);
  await page.keyboard.press(`${mod}+z`); await waitRowsCommit(page, c);
  log('after undo x1', JSON.stringify(await page.evaluate(() => window.__c6.grid.getChanges().rows.map((r) => ({ k: r.rowKey, c: r.columnKeys, now: r.columnKeys.map((k) => r.row[k]), saved: r.columnKeys.map((k) => r.original[k]) })))));
  // 4. 保存 → 印が消える
  await page.evaluate(() => { window.__c6.lastSave = undefined; });
  await page.getByTestId('save').click();
  await page.waitForFunction(() => window.__c6.lastSave, null, { timeout: 30000 });
  await page.waitForTimeout(200);
  log('saved again', await page.getByTestId('toast').textContent(), JSON.stringify(await checkMarks(page)));
  log('server log', JSON.stringify(await page.evaluate(() => 0)));
  log(logs.join('\n'));
  await browser.close();
})();
