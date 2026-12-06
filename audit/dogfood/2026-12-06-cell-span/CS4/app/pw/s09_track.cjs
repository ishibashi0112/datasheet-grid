const L = require('./lib.cjs');
const ch = (page) => page.evaluate(() => { const c = window.__app.grid().getChanges(); return `${c.rowCount} rows/${c.cellCount} cells: ` + c.rows.map((r) => `${r.rowKey}[${r.columnKeys}]`).join(' '); });
async function editCustomer(page, rowKey, code, clickFrac = 0.5) {
  const c = await L.showCell(page, rowKey, 'customer');
  await page.mouse.click(c.x + 40, c.y + c.h * clickFrac);
  await page.keyboard.type(code);
  await page.waitForTimeout(350);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
}
async function menuItems(page) {
  return page.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent.trim()));
}
(async () => {
  const { browser, page, logs } = await L.open();
  await page.evaluate(() => { window.__server.failEvery5 = false; });
  await editCustomer(page, 'INV-2026-0002-1', 'C-02');
  console.log('1. after edit', await ch(page));
  let c = await L.showCell(page, 'INV-2026-0002-1', 'customer');
  await page.screenshot({ path: __dirname + '/shots/09_unsaved_marks.png', clip: { x: 0, y: 140, width: 1100, height: 420 } });
  // 未保存の印の位置
  console.log('   marks', await page.evaluate(() => [...document.querySelectorAll('.invoice-grid .ssg-unsaved-mark')].map((m) => { const cell = m.closest('.ssg-body-cell'); return `${cell.closest('[data-row-key]').getAttribute('data-row-key')}:${cell.getAttribute('data-ssg-col-key')}`; })));
  // ツールチップ
  await page.mouse.move(c.x + 10, c.y + c.h * 0.6);
  await page.waitForTimeout(900);
  console.log('   tooltip', await page.evaluate(() => [...document.querySelectorAll('[role="tooltip"]')].map((t) => t.textContent)));
  // 2. 結合のセルを右クリック(下のほう)して取り消しの項目
  await page.mouse.click(c.x + 40, c.y + c.h - 10, { button: 'right' });
  await page.waitForTimeout(400);
  const items = await menuItems(page);
  console.log('2. context menu items', items, 'active', await L.state(page));
  await page.screenshot({ path: __dirname + '/shots/09_menu.png' });
  const cellItem = page.getByRole('menuitem', { name: /このセルの変更を取り消す/ });
  if (await cellItem.count()) {
    await L.clearLog(page);
    await cellItem.click();
    await page.waitForTimeout(300);
    console.log('   revert cell ->', JSON.stringify(await L.lastLog(page)));
    console.log('   rows', await L.rowsOf(page, 'INV-2026-0002'));
    console.log('   changes', await ch(page));
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
    console.log('   undo revert -> changes', await ch(page));
  } else { await page.keyboard.press('Escape'); }
  // 3. 行番号を右クリック(INV-2 の 3 行目)
  const rh = await page.evaluate(() => { const el = document.querySelector('.invoice-grid [data-row-key="INV-2026-0002-3"] .ssg-row-header-cell'); const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, h: r.height }; });
  await page.mouse.click(rh.x + 10, rh.y + rh.h / 2, { button: 'right' });
  await page.waitForTimeout(400);
  console.log('3. row header menu', await menuItems(page));
  const rowItem = page.getByRole('menuitem', { name: /この行の変更を取り消す/ });
  if (await rowItem.count()) {
    await L.clearLog(page);
    await rowItem.click();
    await page.waitForTimeout(300);
    console.log('   revert row ->', JSON.stringify(await L.lastLog(page)));
    console.log('   rows', await L.rowsOf(page, 'INV-2026-0002'));
    const sp = await page.evaluate(() => [...document.querySelectorAll('.invoice-grid [data-ssg-col-key="customer"].ssg-body-cell--spanned')].slice(0, 6).map((el) => `${el.closest('[data-row-key]').getAttribute('data-row-key')}x${el.getAttribute('aria-rowspan')}`));
    console.log('   customer merges now', sp);
    await page.screenshot({ path: __dirname + '/shots/09_after_row_revert.png', clip: { x: 0, y: 140, width: 1100, height: 420 } });
    await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  } else { await page.keyboard.press('Escape'); }
  // 4. 保存(成功)
  console.log('4. before save', await ch(page));
  await page.getByRole('button', { name: /保存/ }).click();
  await page.waitForTimeout(1200);
  console.log('   server log', JSON.stringify(await page.evaluate(() => window.__server.log.map((l) => ({ ok: l.ok, items: l.payload.map((p) => `${p.id}[${p.columnKeys}]=${p.row.customer}`) })))));
  console.log('   after save', await ch(page));
  // 5. 保存の失敗
  await editCustomer(page, 'INV-2026-0003-1', 'C-03', 0.9);
  await page.evaluate(() => { window.__server.failNext = true; });
  await page.getByRole('button', { name: /保存/ }).click();
  await page.waitForTimeout(1200);
  console.log('5. failed save -> status', await page.locator('.status').textContent(), await ch(page));
  // 6. 変更をすべて取り消す(revertChanges)
  await L.clearLog(page);
  await page.getByRole('button', { name: '変更をすべて取り消す' }).click();
  await page.waitForTimeout(300);
  console.log('6. revertChanges ->', JSON.stringify(await L.lastLog(page)), await ch(page));
  console.log('   INV-3', await L.rowsOf(page, 'INV-2026-0003'));
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log('   undo revertChanges ->', await ch(page));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
