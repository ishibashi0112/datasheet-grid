// 保存した後に元に戻す / やり直す → 保存に送る内容
const { open, changes, rowsLen } = require('./lib.cjs');
const { cell, addLine } = require('./flowlib.cjs');
const q = process.argv[2] || '?rows=100';
(async () => {
  const { browser, page, logs } = await open(q);
  await page.selectOption('#fail-mode', 'never');
  const show = async (label) => { const c = await changes(page); console.log(label.padEnd(30), JSON.stringify({ rows: await rowsLen(page), added: c.added.map((a) => a.row.code), removed: c.removed.map((r) => r.key + ':' + r.row.code), cells: c.rows.map((r) => r.key + ':' + r.cols.join('+')), server: await page.evaluate(() => window.__e5.server.snapshot().length) })); };
  const save = async () => { await page.click('#btn-save'); await page.waitForTimeout(1100); console.log('   save ->', await page.textContent('#message'), JSON.stringify(await page.evaluate(() => { const l = window.__e5.server.log.at(-1); return { i: l.insert, u: l.update, d: l.delete }; }))); };
  const a1 = await addLine(page, 'u-1', '保存してから戻す', 1);
  await (await cell(page, 'L-000005', 'qty')).click(); await page.keyboard.type('55'); await page.keyboard.press('Enter');
  await page.evaluate(() => { const g = window.__e5.grid(); g.applyRows(window.__e5.rows().filter((r) => r.id !== 'L-000007')); });
  await show('before save');
  await save();
  await show('after save');
  // グリッドを押してから Ctrl+Z を 3 回(削除 → セル → 追加の順に戻る)
  await (await cell(page, 'L-000050', 'name')).click();
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200); await show('undo 1 (remove L-7)');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200); await show('undo 2 (qty L-5)');
  await page.keyboard.press('Control+z'); await page.waitForTimeout(200); await show('undo 3 (add u-1)');
  await save();
  await show('after save 2');
  console.log('   server has L-000007', await page.evaluate(() => !!window.__e5.server.snapshot().find((r) => r.id === 'L-000007')), 'server has u-1', await page.evaluate(() => !!window.__e5.server.snapshot().find((r) => r.code === 'U-1')));
  await (await cell(page, 'L-000050', 'name')).click();
  await page.keyboard.press('Control+y'); await page.waitForTimeout(200); await show('redo 1 (add u-1)');
  await page.keyboard.press('Control+y'); await page.waitForTimeout(200); await show('redo 2');
  await page.keyboard.press('Control+y'); await page.waitForTimeout(200); await show('redo 3');
  await save();
  await show('after save 3');
  console.log('   server has L-000007', await page.evaluate(() => !!window.__e5.server.snapshot().find((r) => r.id === 'L-000007')), 'server u-1', JSON.stringify(await page.evaluate(() => window.__e5.server.snapshot().filter((r) => r.code === 'U-1'))), 'client u-1 code', await page.evaluate(() => window.__e5.rows().filter((r) => r.code.toLowerCase() === 'u-1').map((r) => r.code)));
  if (logs.length) console.log(logs.map((l) => l.split('\n')[0].slice(0, 200)).join('\n'));
  await browser.close();
})();
