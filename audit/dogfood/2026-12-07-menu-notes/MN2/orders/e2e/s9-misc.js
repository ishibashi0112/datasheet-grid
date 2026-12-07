const L = require('./lib');
const { launch, gotoGrid, clickCell, cellBox, menuItems, clickMenuItem, SHOTS } = L;
const dlg = (page) => page.locator('[role="dialog"].ssg-note-editor');
const changes = (page) => page.evaluate(() => window.__mn2.notesChanges.map((c) => [c.change.type, c.change.rowKey, c.change.columnKey, c.change.note?.text ?? null]));
const focusDesc = (page) => page.evaluate(() => { const a = document.activeElement; return (a.tagName + '.' + (a.className || '')).slice(0, 40) + (a.textContent && a.tagName === 'BUTTON' ? ':' + a.textContent : ''); });
(async () => {
  // 1) Mac note editor
  let { browser, page, logs } = await launch({ mac: true });
  await page.goto(L.BASE + '/orders'); await page.evaluate(() => localStorage.clear());
  await gotoGrid(page, '/orders?fail=0');
  await clickCell(page, 'o-1', 'customer');
  await page.keyboard.press('Shift+F2');
  await page.getByRole('textbox', { name: 'Note text' }).waitFor();
  await page.waitForTimeout(100);
  console.log('1 mac hint', await dlg(page).locator('.ssg-note-editor-hint').textContent());
  await page.keyboard.type('mac note');
  // 2) Tab cycling
  const tabs = [];
  for (let i = 0; i < 4; i++) { await page.keyboard.press('Tab'); tabs.push(await focusDesc(page)); }
  await page.keyboard.press('Shift+Tab'); tabs.push('S-Tab:' + await focusDesc(page));
  console.log('2 tab order', JSON.stringify(tabs));
  await page.getByRole('textbox', { name: 'Note text' }).focus();
  await page.keyboard.press('Meta+Enter');
  await page.waitForTimeout(300);
  console.log('1 Meta+Enter saved', JSON.stringify(await changes(page)), 'open', await dlg(page).count());
  // Ctrl+Enter on Mac?
  await clickCell(page, 'o-1', 'region');
  await page.keyboard.press('Shift+F2');
  await page.getByRole('textbox', { name: 'Note text' }).waitFor(); await page.waitForTimeout(100);
  await page.keyboard.type('ctrl');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  console.log('1b Ctrl+Enter on Mac: open', await dlg(page).count(), 'value', JSON.stringify(await dlg(page).locator('textarea').inputValue().catch(() => null)));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await browser.close();

  ({ browser, page, logs } = await launch({ viewport: { width: 1280, height: 600 } }));
  await gotoGrid(page, '/orders?fail=0');
  // 3) right-click near the right edge and near the bottom
  const nb = await cellBox(page, 'o-2', 'note');
  await page.mouse.click(nb.x + nb.width - 30, nb.y + 15, { button: 'right' });
  await page.waitForTimeout(300);
  const mb = await page.locator('[role="menu"]').boundingBox();
  console.log('3 right edge click x', Math.round(nb.x + nb.width - 30), 'menu', JSON.stringify(mb), 'within 1280?', mb.x + mb.width <= 1280);
  await page.keyboard.press('Escape');
  // 4) right-click while editing a cell
  await clickCell(page, 'o-3', 'customer');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const ce = await page.locator('.ssg-cell-editor').count();
  await page.keyboard.type(' X');
  const cb = await cellBox(page, 'o-3', 'customer');
  await page.mouse.click(cb.x + 30, cb.y + 18, { button: 'right' });
  await page.waitForTimeout(300);
  console.log('4 editing then right-click on the editor: cell editor', ce, '-> menus', await page.locator('[role="menu"]').count(), 'editor still', await page.locator('.ssg-cell-editor').count());
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  await page.keyboard.press('Escape'); await page.waitForTimeout(100);
  // right-click another cell while editing
  await clickCell(page, 'o-4', 'customer');
  await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  await page.keyboard.type(' Y');
  await clickCell(page, 'o-6', 'customer', { button: 'right' });
  await page.waitForTimeout(300);
  const rws = await L.rows(page);
  console.log('4b editing o-4 then right-click o-6: menus', await page.locator('[role="menu"]').count(), 'editor', await page.locator('.ssg-cell-editor').count(), 'o-4.customer', JSON.stringify(rws[3].customer));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  // 5) right-click while note editor open
  await clickCell(page, 'o-5', 'region');
  await page.keyboard.press('Shift+F2');
  await page.getByRole('textbox', { name: 'Note text' }).waitFor(); await page.waitForTimeout(100);
  await page.keyboard.type('half typed');
  await clickCell(page, 'o-7', 'region', { button: 'right' });
  await page.waitForTimeout(300);
  console.log('5 right-click while note open: note open', await dlg(page).count(), 'menus', await page.locator('[role="menu"]').count(), 'changes', JSON.stringify((await changes(page)).slice(-1)));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  // 6) note on readOnly pinned column
  await clickCell(page, 'o-2', 'orderNo');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  console.log('6 readOnly pinned column: editor open', await dlg(page).count());
  if (await dlg(page).count()) { await page.keyboard.type('pinned note'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(300); }
  console.log('6 changes', JSON.stringify((await changes(page)).slice(-1)));
  // 9) page scroll follows the cell
  await clickCell(page, 'o-3', 'status');
  await page.keyboard.press('Shift+F2');
  await page.getByRole('textbox', { name: 'Note text' }).waitFor(); await page.waitForTimeout(150);
  const d0 = await dlg(page).boundingBox(); const c0 = await cellBox(page, 'o-3', 'status');
  await page.mouse.move(640, 20);
  await page.mouse.wheel(0, 120);
  await page.waitForTimeout(400);
  const d1 = await dlg(page).boundingBox().catch(() => null); const c1 = await cellBox(page, 'o-3', 'status');
  console.log('9 page scroll: scrollY', await page.evaluate(() => scrollY), 'cell dy', Math.round(c1.y - c0.y), 'editor dy', d1 ? Math.round(d1.y - d0.y) : 'closed');
  await page.keyboard.press('Escape');
  await browser.close();

  // 7) ?ro=1 (no onCellNotesChange) and 8) ?readonly=1
  for (const q of ['ro=1', 'readonly=1']) {
    ({ browser, page, logs } = await launch({}));
    await gotoGrid(page, '/orders?fail=0&' + q);
    await page.waitForTimeout(300);
    await clickCell(page, 'o-1', 'customer', { button: 'right' });
    await page.waitForTimeout(250);
    console.log(q, 'cell w/o note:', JSON.stringify(await menuItems(page)));
    await page.keyboard.press('Escape');
    await clickCell(page, 'o-3', 'amount', { button: 'right' });
    await page.waitForTimeout(250);
    console.log(q, 'cell with note:', JSON.stringify((await menuItems(page)).filter((i) => /note/i.test(i))));
    await page.keyboard.press('Escape');
    await clickCell(page, 'o-1', 'customer');
    await page.keyboard.press('Shift+F2');
    await page.waitForTimeout(400);
    console.log(q, 'Shift+F2 on cell w/o note: open', await dlg(page).count());
    if (await dlg(page).count()) { await page.keyboard.type('ro test'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(300); console.log(q, 'changes', JSON.stringify(await changes(page))); }
    await page.screenshot({ path: `${SHOTS}/s9-${q.replace('=1', '')}.png` });
    await browser.close();
  }
})();
