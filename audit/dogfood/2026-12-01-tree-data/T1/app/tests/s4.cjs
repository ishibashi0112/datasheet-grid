const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  const rowOf = (id) => g((id) => window.__app.rows().find((r) => r.id === id), id);
  const pick = async (ids, k) => { const o = {}; for (const id of ids) o[id] = (await rowOf(id))[k]; return o; };
  await page.locator('.ssg-body-row[data-pane="center"][data-row-key="sales-d1-s1"] .ssg-tree-toggle').click();
  await page.waitForTimeout(400);
  // C. 親(第一課)から子 3 行の予算へ Excel の TSV を貼る
  await L.clickCell(page, 'sales-d1-s1', 'budget');
  await page.evaluate(() => navigator.clipboard.writeText('¥1,000,000\r\n¥2,000,000\r\n¥3,000,000\r\n¥4,000,000\r\n'));
  await page.keyboard.press('Control+V');
  await page.waitForTimeout(400);
  const ids = ['sales-d1-s1', 'sales-d1-s1-t1', 'sales-d1-s1-t2', 'sales-d1-s1-t3', 'sales-d1-s1-t4'];
  console.log('C 貼り付け後の予算', await pick(ids, 'budget'));
  console.log('C 選択', JSON.stringify(await g(() => window.__app.grid().getSelection())));
  await L.check(page, 'C の後');
  await L.shot(page, '08-paste.png');
  // C2. 2 列(責任者 + 人数)を 第一営業部〜第一課 Bチームへ
  await L.clickCell(page, 'sales-d1', 'manager');
  await page.evaluate(() => navigator.clipboard.writeText('部長A\t99\n課長B\t98\nリーダーC\t5\nリーダーD\t6'));
  await page.keyboard.press('Control+V');
  await page.waitForTimeout(400);
  const ids2 = ['sales-d1', 'sales-d1-s1', 'sales-d1-s1-t1', 'sales-d1-s1-t2'];
  console.log('C2 責任者', await pick(ids2, 'manager'), '人数', await pick(ids2, 'headcount'));
  // D. フィルハンドル: Aチームの予算から下へ、第二課(親)まで
  await L.clickCell(page, 'sales-d1-s1-t1', 'budget');
  await page.keyboard.down('Shift');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.up('Shift');
  await page.waitForTimeout(200);
  const fh = await page.evaluate(() => { const e = document.querySelector('.ssg-fill-handle'); const b = e?.getBoundingClientRect(); return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2 } : null; });
  console.log('D フィルハンドル', fh);
  const target = await L.cellBox(page, 'sales-d1-s2', 'budget');
  await page.mouse.move(fh.x, fh.y);
  await page.mouse.down();
  await page.mouse.move(fh.x, fh.y + 40, { steps: 4 });
  await page.mouse.move(fh.x, target.y + target.height / 2 + 36, { steps: 12 });
  await page.waitForTimeout(200);
  await L.shot(page, '09-fill-drag.png');
  await page.mouse.up();
  await page.waitForTimeout(400);
  const ids3 = ['sales-d1-s1-t1', 'sales-d1-s1-t2', 'sales-d1-s1-t3', 'sales-d1-s1-t12', 'sales-d1-s2', 'sales-d1-s3'];
  console.log('D フィル後の予算', await pick(ids3, 'budget'));
  await L.check(page, 'D の後');
  await L.shot(page, '10-fill-after.png');
  // E. Delete: 第一営業部の予算〜Bチームの予算
  await L.clickCell(page, 'sales-d1', 'budget');
  await page.keyboard.down('Shift');
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');
  await page.keyboard.up('Shift');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  console.log('E Delete 後', await pick(['sales-d1', 'sales-d1-s1', 'sales-d1-s1-t1', 'sales-d1-s1-t2'], 'budget'));
  await L.check(page, 'E の後');
  console.log('変更', JSON.stringify(await g(() => { const c = window.__app.grid().getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.map((r) => [r.rowKey, r.columnKeys]) }; })));
  // 元に戻す 3 回
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Control+Z'); await page.waitForTimeout(200); }
  console.log('undo 4 回後', await pick(['sales-d1', 'sales-d1-s1-t1', 'sales-d1-s1-t2'], 'budget'), await pick(['sales-d1', 'sales-d1-s1'], 'manager'));
  await L.check(page, 'undo の後');
  console.log(logs.join('\n'));
  await browser.close();
})();
