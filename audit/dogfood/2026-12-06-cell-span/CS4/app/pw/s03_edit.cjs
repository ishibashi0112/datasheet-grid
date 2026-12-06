const { open, cellBox } = require('./lib.cjs');
const snap = (page) => page.evaluate(() => {
  const g = window.__app.grid();
  const ch = g.getChanges();
  return {
    log: window.__app.rowsChangeLog.map((e) => e.changed),
    changes: ch.rows.map((r) => ({ k: r.rowKey, cols: r.columnKeys })),
    rowCount: ch.rowCount, cellCount: ch.cellCount,
    active: g.getActiveCell(),
  };
});
const rowsOf = (page, prefix) => page.evaluate((prefix) => window.__app.rows().filter((r) => r.id.startsWith(prefix)).map((r) => `${r.id}|${r.customer}|${r.itemCode}|${r.qty}|${r.unit}|${r.unitPrice}`), prefix);
(async () => {
  const { browser, page, logs } = await open();
  const clear = () => page.evaluate(() => { window.__app.rowsChangeLog.length = 0; });
  // 1. 結合した取引先を検索できる選択エディタで直す
  let c = await cellBox(page, 'INV-2026-0002-1', 'customer');
  await page.mouse.click(c.x + 60, c.y + c.h * 0.7); // 真ん中より下を押す
  await clear();
  await page.keyboard.type('C-02');
  await page.waitForTimeout(400);
  await page.screenshot({ path: __dirname + '/shots/03_editor_open.png' });
  const editorInfo = await page.evaluate(() => {
    const input = document.activeElement;
    const r = input.getBoundingClientRect();
    return { tag: input.tagName, value: input.value, y: r.y, h: r.height, role: input.getAttribute('role') };
  });
  console.log('editor', editorInfo);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  let s = await snap(page);
  console.log('1. after customer edit: onRowsChange calls =', s.log.length, JSON.stringify(s.log));
  console.log('   changes', s.rowCount, s.cellCount, 'active', s.active);
  console.log('   rows', await rowsOf(page, 'INV-2026-0002'));
  await page.screenshot({ path: __dirname + '/shots/03_after_customer_edit.png' });
  // 2. 元に戻す 1 回
  await clear();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  s = await snap(page);
  console.log('2. undo: calls', s.log.length, JSON.stringify(s.log), 'changes', s.rowCount, s.cellCount);
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(300);
  s = await snap(page);
  console.log('2b. redo: calls', s.log.length, 'changes', s.rowCount, s.cellCount);
  console.log('   rows', await rowsOf(page, 'INV-2026-0002'));
  // 3. 結合した取引先の行の品目を選ぶ(fillRow)
  await clear();
  c = await cellBox(page, 'INV-2026-0002-3', 'itemCode');
  await page.mouse.click(c.x + 30, c.y + c.h / 2);
  await page.keyboard.type('P-013');
  await page.waitForTimeout(400);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  s = await snap(page);
  console.log('3. item fillRow: calls', s.log.length, JSON.stringify(s.log), 'changes', s.rowCount, s.cellCount);
  console.log('   rows', await rowsOf(page, 'INV-2026-0002'));
  // 4. Delete on merged customer
  await clear();
  c = await cellBox(page, 'INV-2026-0003-1', 'customer');
  await page.mouse.click(c.x + 60, c.y + c.h - 5);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  s = await snap(page);
  console.log('4. Delete customer: calls', s.log.length, JSON.stringify(s.log));
  console.log('   rows', await rowsOf(page, 'INV-2026-0003'));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('   after undo rows', await rowsOf(page, 'INV-2026-0003'));
  // 5. Delete on subtotal
  await clear();
  c = await cellBox(page, 'INV-2026-0003-S', 'itemCode');
  await page.mouse.click(c.x + 300, c.y + c.h / 2);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  s = await snap(page);
  console.log('5. Delete subtotal: calls', s.log.length, JSON.stringify(s.log), 'active', s.active);
  // 5b. Enter / typing on subtotal
  await page.keyboard.type('9');
  await page.waitForTimeout(300);
  const ed = await page.evaluate(() => document.activeElement?.tagName + ' ' + (document.activeElement?.className || ''));
  console.log('   typing on subtotal -> focus', ed);
  await page.keyboard.press('Escape');
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
