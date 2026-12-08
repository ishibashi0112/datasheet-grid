// Scenario 1: mouse right-click inside / outside the range / on row numbers; each item's target
const L = require('./lib');
const { launch, gotoGrid, clickCell, rowHeaderBox, menuItems, clickMenuItem, state, rows, log, clip, SHOTS } = L;
const pick = (r, keys) => keys.map((k) => r[k]);
(async () => {
  const mac = process.env.MAC === '1';
  const mod = mac ? 'Meta' : 'Control';
  const { browser, page, logs } = await launch({ mac });
  await gotoGrid(page, process.env.PATHNAME || '/orders');
  const before = await rows(page);
  const byId = (rs, id) => rs.find((r) => r.id === id);

  // 1) select o-2..o-4 x customer..region, right-click INSIDE (o-3 / customer)
  await clickCell(page, 'o-2', 'customer');
  await clickCell(page, 'o-4', 'region', { modifiers: ['Shift'] });
  let st = await state(page);
  await clickCell(page, 'o-3', 'customer', { button: 'right' });
  await page.waitForTimeout(250);
  console.log('INSIDE items:', JSON.stringify(await menuItems(page)));
  await page.screenshot({ path: `${SHOTS}/s1-inside${mac ? '-mac' : ''}.png` });
  await clickMenuItem(page, 'Copy');
  await page.waitForTimeout(300);
  const c1 = await clip(page);
  const exp1 = [2, 3, 4].map((i) => { const r = before[i - 1]; return [r.customer, { na: 'North America', emea: 'EMEA', apac: 'APAC', jp: 'Japan', latam: 'LATAM' }[r.region]].join('\t'); }).join('\n');
  console.log('copy range ok?', c1.replace(/\r?\n$/, '') === exp1, JSON.stringify(c1));
  const selAfter = (await state(page)).selection;
  console.log('selection unchanged by right-click:', JSON.stringify(st.selection) === JSON.stringify(selAfter), JSON.stringify(selAfter));

  // 2) right-click OUTSIDE the range (o-10 / note) -> Clear contents affects only o-10.note
  await clickCell(page, 'o-7', 'note', { button: 'right' });
  await page.waitForTimeout(250);
  console.log('OUTSIDE items:', JSON.stringify(await menuItems(page)));
  await clickMenuItem(page, 'Clear contents');
  await page.waitForTimeout(300);
  let after = await rows(page);
  const changed = after.filter((r, i) => JSON.stringify(r) !== JSON.stringify(before[i])).map((r) => r.id + ':' + JSON.stringify(r.note));
  console.log('clear outside -> changed rows:', changed, 'o-7 before', JSON.stringify(byId(before, 'o-7').note));

  // 3) Undo with Ctrl/Cmd+Z
  await page.keyboard.press(`${mod}+z`);
  await page.waitForTimeout(300);
  after = await rows(page);
  console.log('after undo o-7 note:', JSON.stringify(byId(after, 'o-7').note));

  // 4) row number right-click (o-6), not in selection -> Delete row
  let hb = await rowHeaderBox(page, 'o-6');
  await page.mouse.click(hb.x + 10, hb.y + 10, { button: 'right' });
  await page.waitForTimeout(250);
  console.log('ROWHEADER items:', JSON.stringify(await menuItems(page)), 'aria-label', await page.getAttribute('[role="menu"]', 'aria-label'));
  await page.screenshot({ path: `${SHOTS}/s1-rowheader${mac ? '-mac' : ''}.png` });
  await clickMenuItem(page, 'Delete row');
  await page.waitForTimeout(300);
  after = await rows(page);
  console.log('delete row: length', before.length, '->', after.length, 'o-6 gone?', !byId(after, 'o-6'), 'neighbors', after[4].id, after[5].id);

  // 5) rows 8..10 selected by row headers, right-click on o-9's row number
  hb = await rowHeaderBox(page, 'o-8');
  await page.mouse.click(hb.x + 10, hb.y + 10);
  hb = await rowHeaderBox(page, 'o-10');
  await L.clickAt(page, hb, { modifiers: ['Shift'] });
  hb = await rowHeaderBox(page, 'o-9');
  await page.mouse.click(hb.x + 10, hb.y + 10, { button: 'right' });
  await page.waitForTimeout(250);
  console.log('ROWHEADER(in sel) items:', JSON.stringify(await menuItems(page)));
  await clickMenuItem(page, 'Insert 3 rows above');
  await page.waitForTimeout(300);
  after = await rows(page);
  const i8 = after.findIndex((r) => r.id === 'o-8');
  console.log('insert 3 above o-8: ids around', after.slice(i8 - 4, i8 + 2).map((r) => r.id), 'len', after.length);
  st = await state(page);
  console.log('active after insert', JSON.stringify(st.activeCell ?? null), JSON.stringify(st.selection));
  console.log('log', JSON.stringify(await log(page)));
  console.log(logs.filter((l) => !/HMR|Fast Refresh|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
