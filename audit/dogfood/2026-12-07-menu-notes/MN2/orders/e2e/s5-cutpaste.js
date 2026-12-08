// Scenario 5: cut/paste mixing menu and keys, undo, insert/delete while sorted+filtered, notes following rows
const L = require('./lib');
const { launch, gotoGrid, clickCell, menuItems, clickMenuItem, state, rows, notes, clip, SHOTS } = L;
const get = (rs, id) => rs.find((r) => r.id === id);
(async () => {
  const mac = process.env.MAC === '1';
  const mod = mac ? 'Meta' : 'Control';
  const { browser, page, logs } = await launch({ mac });
  await page.goto(L.BASE + '/orders'); await page.evaluate(() => localStorage.clear());
  await gotoGrid(page, '/orders?fail=0');
  const r0 = await rows(page);
  // A) select o-1..o-2 note column, cut via menu, paste via key at o-11 note
  await clickCell(page, 'o-1', 'note');
  await clickCell(page, 'o-3', 'note', { modifiers: ['Shift'] });
  await clickCell(page, 'o-2', 'note', { button: 'right' });
  await page.waitForTimeout(200);
  await clickMenuItem(page, 'Cut');
  await page.waitForTimeout(300);
  const dotted = await page.locator('.ssg-copy-range, [class*="copy-range"]').count();
  console.log('A cut clipboard', JSON.stringify(await clip(page)), 'dotted overlay elements', dotted);
  await clickCell(page, 'o-11', 'note');
  await page.keyboard.press(`${mod}+v`);
  await page.waitForTimeout(400);
  let r = await rows(page);
  console.log('A after key paste: src', ['o-1', 'o-2', 'o-3'].map((id) => get(r, id).note), 'dst', ['o-11', 'o-12', 'o-13'].map((id) => get(r, id).note), 'expected', ['o-1', 'o-2', 'o-3'].map((id) => get(r0, id).note));
  await page.keyboard.press(`${mod}+z`);
  await page.waitForTimeout(300);
  r = await rows(page);
  console.log('A after undo: src', ['o-1', 'o-2', 'o-3'].map((id) => get(r, id).note), 'dst', ['o-11', 'o-12', 'o-13'].map((id) => get(r, id).note));

  // B) cut via key, paste via menu (outside selection target) at o-20 customer
  await clickCell(page, 'o-4', 'customer');
  await page.keyboard.press(`${mod}+x`);
  await page.waitForTimeout(200);
  await clickCell(page, 'o-9', 'customer', { button: 'right' });
  await page.waitForTimeout(200);
  console.log('B paste item', JSON.stringify((await menuItems(page)).filter((i) => /Paste/.test(i))));
  await clickMenuItem(page, 'Paste');
  await page.waitForTimeout(500);
  r = await rows(page);
  console.log('B after menu paste: o-4', JSON.stringify(get(r, 'o-4').customer), 'o-9', JSON.stringify(get(r, 'o-9').customer), 'orig o-4', get(r0, 'o-4').customer, 'sel', JSON.stringify((await state(page)).selection));
  await page.keyboard.press(`${mod}+z`);
  await page.waitForTimeout(300);
  r = await rows(page);
  console.log('B after undo: o-4', JSON.stringify(get(r, 'o-4').customer), 'o-9', JSON.stringify(get(r, 'o-9').customer));

  // C) paste of a multi-line clipboard via menu inside a range
  await page.evaluate(() => navigator.clipboard.writeText('A1\tB1\nA2\tB2'));
  await clickCell(page, 'o-11', 'customer');
  await clickCell(page, 'o-12', 'region', { modifiers: ['Shift'] });
  await clickCell(page, 'o-12', 'customer', { button: 'right' });
  await page.waitForTimeout(200);
  await clickMenuItem(page, 'Paste');
  await page.waitForTimeout(400);
  r = await rows(page);
  console.log('C paste 2x2 inside range: o-11', get(r, 'o-11').customer, get(r, 'o-11').region, 'o-12', get(r, 'o-12').customer, get(r, 'o-12').region);
  await page.keyboard.press(`${mod}+z`);
  await page.waitForTimeout(300);

  // D) sorted by amount desc + filter region=Japan, insert 2 rows below / delete rows on view rows, check positions in rows
  await page.evaluate(() => window.__mn2.handle().applyState({ sort: [{ columnKey: 'amount', direction: 'desc' }], filters: { globalText: '', columnFilters: { region: { kind: 'select', value: 'jp' } } } }));
  await page.waitForTimeout(400);
  const viewKeys = await page.evaluate(() => [0, 1, 2, 3].map((i) => window.__mn2.handle().getRowKey(i)));
  console.log('D view keys', viewKeys);
  // add a note on the 2nd view row, then delete it via menu, then undo
  const k1 = viewKeys[1];
  await clickCell(page, k1, 'customer');
  await page.keyboard.press('Shift+F2');
  await page.waitForSelector('[role="dialog"]');
  await page.keyboard.type('note on sorted row');
  await page.keyboard.press(`${mod}+Enter`);
  await page.waitForTimeout(300);
  await clickCell(page, viewKeys[0], 'customer');
  await clickCell(page, viewKeys[1], 'customer', { modifiers: ['Shift'] });
  await clickCell(page, viewKeys[1], 'customer', { button: 'right' });
  await page.waitForTimeout(200);
  console.log('D items', JSON.stringify((await menuItems(page)).filter((i) => /row/i.test(i))));
  await clickMenuItem(page, 'Insert 2 rows below');
  await page.waitForTimeout(400);
  r = await rows(page);
  const iA = r.findIndex((x) => x.id === viewKeys[0]);
  const iB = r.findIndex((x) => x.id === viewKeys[1]);
  const newIds = r.filter((x) => x.id.startsWith('new-')).map((x) => [x.id, r.indexOf(x)]);
  console.log('D rows idx', viewKeys[0], iA, viewKeys[1], iB, 'new', JSON.stringify(newIds), 'shown', JSON.stringify(await page.evaluate(() => window.__mn2.handle().getRowCounts())), 'active', JSON.stringify((await state(page)).activeCell));
  // delete the two target rows
  await clickCell(page, viewKeys[0], 'customer');
  await clickCell(page, viewKeys[1], 'customer', { modifiers: ['Shift'] });
  await clickCell(page, viewKeys[0], 'customer', { button: 'right' });
  await page.waitForTimeout(200);
  await clickMenuItem(page, 'Delete 2 rows');
  await page.waitForTimeout(400);
  r = await rows(page);
  console.log('D after delete: still there?', viewKeys.slice(0, 2).map((k) => !!get(r, k)), 'len', r.length, 'notes keep', JSON.stringify((await notes(page)).filter((n) => n.rowKey === k1)), 'view0 now', await page.evaluate(() => window.__mn2.handle().getRowKey(0)));
  await page.keyboard.press(`${mod}+z`);
  await page.waitForTimeout(400);
  r = await rows(page);
  const markBack = await page.evaluate((k) => document.querySelector(`.ssg-body-row[data-row-key="${k}"] [data-ssg-col-key="customer"]`)?.classList.contains('ssg-body-cell--has-note'), k1);
  console.log('D after undo: back?', viewKeys.slice(0, 2).map((k) => r.findIndex((x) => x.id === k)), 'mark back on', k1, markBack);
  // notes are not undone: undo once more should undo the insert, not the note
  await page.keyboard.press(`${mod}+z`);
  await page.waitForTimeout(400);
  r = await rows(page);
  console.log('D 2nd undo: new rows left', r.filter((x) => x.id.startsWith('new-')).length, 'note still', (await notes(page)).some((n) => n.rowKey === k1));
  await page.screenshot({ path: `${SHOTS}/s5-sorted.png` });
  console.log(logs.filter((l) => !/HMR|Fast Refresh|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
