// Scenario 4: notes — open / write / save / cancel / delete / read-only / IME / outside click / scroll / right edge / export
const L = require('./lib');
const { launch, gotoGrid, clickCell, cellBox, menuItems, clickMenuItem, state, rows, notes, SHOTS } = L;
const dlg = (page) => page.locator('[role="dialog"].ssg-note-editor');
const changes = (page) => page.evaluate(() => window.__mn2.notesChanges.map((c) => c.change));
const lastChange = async (page) => { const c = await changes(page); return c[c.length - 1]; };
const hasMark = (page, rk, col) => page.evaluate(([rk, col]) => {
  const el = document.querySelector(`.ssg-body-row[data-row-key="${rk}"] [data-ssg-col-key="${col}"]`);
  return el ? { mark: el.classList.contains('ssg-body-cell--has-note'), desc: el.getAttribute('aria-description'), tip: el.getAttribute('data-ssg-tooltip') } : null;
}, [rk, col]);
(async () => {
  const mac = process.env.MAC === '1';
  const mod = mac ? 'Meta' : 'Control';
  const { browser, page, logs } = await launch({ mac });
  await page.goto(L.BASE + '/orders');
  await page.evaluate(() => localStorage.clear());
  await gotoGrid(page, '/orders?fail=0');

  // 1) Add via menu, multi-line, Ctrl/Cmd+Enter
  await clickCell(page, 'o-1', 'amount', { button: 'right' });
  await page.waitForTimeout(200);
  await clickMenuItem(page, 'Add note');
  await dlg(page).waitFor();
  console.log('1 dialog name', await dlg(page).getAttribute('aria-label'), 'hint', await dlg(page).locator('.ssg-note-editor-hint').textContent());
  await page.keyboard.type('Customer asked');
  await page.keyboard.press('Enter');
  await page.keyboard.type('for a split invoice');
  await page.keyboard.press(`${mod}+Enter`);
  await page.waitForTimeout(300);
  console.log('1 closed?', (await dlg(page).count()) === 0, 'change', JSON.stringify(await lastChange(page)), 'mark', JSON.stringify(await hasMark(page, 'o-1', 'amount')));
  console.log('1 focus back', await page.evaluate(() => document.activeElement?.className), JSON.stringify((await state(page)).activeCell));
  // hover tooltip
  const b1 = await cellBox(page, 'o-1', 'amount');
  await page.mouse.move(b1.x + 60, b1.y + 18);
  await page.waitForTimeout(1200);
  console.log('1 tooltip', JSON.stringify(await page.$$eval('[role="tooltip"], .ssg-tooltip', (e) => e.map((x) => x.textContent))));

  // 2) column cellNote + written note (o-10 amount > 75,000)
  await clickCell(page, 'o-10', 'amount');
  await page.keyboard.press('Shift+F2');
  await dlg(page).waitFor();
  await page.keyboard.type('Approved by CFO');
  await page.keyboard.press(`${mod}+Enter`);
  await page.waitForTimeout(300);
  const b10 = await cellBox(page, 'o-10', 'amount');
  await page.mouse.move(b10.x + 60, b10.y + 18);
  await page.waitForTimeout(1200);
  console.log('2 mark', JSON.stringify(await hasMark(page, 'o-10', 'amount')), 'tooltip', JSON.stringify(await page.$$eval('[role="tooltip"], .ssg-tooltip', (e) => e.map((x) => x.textContent))));
  await page.screenshot({ path: `${SHOTS}/s4-tooltip${mac ? '-mac' : ''}.png` });

  // 3) Shift+F2 edit + click outside -> saves edit
  await clickCell(page, 'o-1', 'amount');
  await page.keyboard.press('Shift+F2');
  await dlg(page).waitFor();
  console.log('3 prefilled', JSON.stringify(await dlg(page).locator('textarea').inputValue()), 'caret', await page.evaluate(() => document.activeElement.selectionStart + '/' + document.activeElement.value.length));
  await page.keyboard.press(`${mod}+End`);
  await page.keyboard.type(' (urgent)');
  await page.mouse.click(400, 40); // page header outside grid
  await page.waitForTimeout(300);
  console.log('3 closed?', (await dlg(page).count()) === 0, 'change', JSON.stringify(await lastChange(page)), 'focus', await page.evaluate(() => document.activeElement?.tagName + '.' + document.activeElement?.className));

  // 4) Esc cancels
  const n4 = (await changes(page)).length;
  await clickCell(page, 'o-1', 'amount');
  await page.keyboard.press('Shift+F2');
  await dlg(page).waitFor();
  await page.keyboard.type('zzz');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('4 closed?', (await dlg(page).count()) === 0, 'no change?', (await changes(page)).length === n4, 'focus', await page.evaluate(() => document.activeElement?.className));
  // Esc again: should not clear anything weird
  // 5) Edit + Delete via menu
  await clickCell(page, 'o-1', 'amount', { button: 'right' });
  await page.waitForTimeout(200);
  console.log('5 items', JSON.stringify((await menuItems(page)).filter((i) => /note/i.test(i))));
  await clickMenuItem(page, 'Delete note');
  await page.waitForTimeout(300);
  console.log('5 change', JSON.stringify(await lastChange(page)), 'mark', JSON.stringify(await hasMark(page, 'o-1', 'amount')));

  // 6) read-only note (o-2 customer)
  await clickCell(page, 'o-2', 'customer', { button: 'right' });
  await page.waitForTimeout(200);
  console.log('6 items', JSON.stringify((await menuItems(page)).filter((i) => /note/i.test(i))));
  await clickMenuItem(page, 'View note');
  await dlg(page).waitFor();
  console.log('6 readonly?', await dlg(page).locator('textarea').getAttribute('readonly'), 'buttons', JSON.stringify(await dlg(page).locator('button').allTextContents()), 'hint', await dlg(page).locator('.ssg-note-editor-hint').textContent());
  await page.keyboard.type('x');
  await page.keyboard.press(`${mod}+Enter`);
  await page.waitForTimeout(200);
  console.log('6 after typing+save: open?', await dlg(page).count(), 'value', JSON.stringify(await dlg(page).locator('textarea').inputValue().catch(() => null)));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);

  // 7) server note with readOnly:false (o-3 amount) is editable
  await clickCell(page, 'o-3', 'amount', { button: 'right' });
  await page.waitForTimeout(200);
  console.log('7 items', JSON.stringify((await menuItems(page)).filter((i) => /note/i.test(i))));
  await page.keyboard.press('Escape');

  // 8) IME composition (CDP) in a new note at o-4 customer
  await clickCell(page, 'o-4', 'customer');
  await page.keyboard.press('Shift+F2');
  await dlg(page).waitFor();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.imeSetComposition', { text: 'かいぎ', selectionStart: 3, selectionEnd: 3 });
  await page.waitForTimeout(100);
  await cdp.send('Input.imeSetComposition', { text: '会議', selectionStart: 2, selectionEnd: 2 });
  await page.waitForTimeout(100);
  await cdp.send('Input.insertText', { text: '会議' });
  await page.keyboard.type(' 12/10');
  await page.keyboard.press(`${mod}+Enter`);
  await page.waitForTimeout(300);
  console.log('8 change', JSON.stringify(await lastChange(page)));

  // 9) long text
  await clickCell(page, 'o-5', 'customer');
  await page.keyboard.press('Shift+F2');
  await dlg(page).waitFor();
  const long = 'Long note. '.repeat(60) + '\n' + '長いメモの文です。'.repeat(20);
  await page.keyboard.insertText(long);
  await page.screenshot({ path: `${SHOTS}/s4-long${mac ? '-mac' : ''}.png` });
  console.log('9 dialog box', JSON.stringify(await dlg(page).boundingBox()), 'textarea', JSON.stringify(await dlg(page).locator('textarea').boundingBox()));
  await page.keyboard.press(`${mod}+Enter`);
  await page.waitForTimeout(300);
  console.log('9 saved length', (await lastChange(page)).note?.text.length, long.length);

  // 10) scroll the table while open -> saves & closes
  await clickCell(page, 'o-6', 'customer');
  await page.keyboard.press('Shift+F2');
  await dlg(page).waitFor();
  await page.keyboard.type('typed before scroll');
  const gb = await page.locator('.ssg-root').boundingBox();
  await page.mouse.move(gb.x + 400, gb.y + 300);
  await page.mouse.wheel(0, 400);
  await page.waitForTimeout(500);
  console.log('10 open after table scroll?', await dlg(page).count(), 'change', JSON.stringify(await lastChange(page)));

  // 11) right-edge cell -> opens to the left
  await page.evaluate(() => window.__mn2.handle().scrollToTop());
  await page.waitForTimeout(300);
  await clickCell(page, 'o-1', 'note');
  await page.keyboard.press('Shift+F2');
  await dlg(page).waitFor();
  const cb = await cellBox(page, 'o-1', 'note');
  console.log('11 cell', JSON.stringify(cb), 'dialog', JSON.stringify(await dlg(page).boundingBox()), 'viewport 1280');
  await page.screenshot({ path: `${SHOTS}/s4-rightedge${mac ? '-mac' : ''}.png` });
  await page.keyboard.press('Escape');

  // 12) export with notes
  await page.click('[data-testid="export"]');
  await page.waitForTimeout(200);
  const exp = await page.evaluate(() => window.__mn2.handle().getExportData({ includeNotes: true }));
  const cols = exp.columns.map((c) => c.key);
  console.log('12 export notes', JSON.stringify(exp.notes.map((n) => ({ ...n, text: n.text.slice(0, 40), rowId: exp.rows[n.row]?.[0]?.value, colKey: cols[n.col] }))));
  console.log('notes state', JSON.stringify((await notes(page)).map((n) => `${n.rowKey}/${n.columnKey}:${n.text.slice(0, 20)}${n.readOnly ? ' (ro)' : ''}`)));
  console.log('localStorage', await page.evaluate(() => localStorage.getItem('mn2.orderNotes.v1')?.slice(0, 300)));
  console.log(logs.filter((l) => !/HMR|Fast Refresh|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
