// Mobile 390px + touch: add an expense through the new row.
const { open, reset, SHOTS, printLogs, state } = require('./lib');
const sum = (s) => ({ rowsLen: s.rowsLen, newRow: s.newRow, bar: s.bar, active: s.active && `${s.active.row?.slice(0, 9)}/${s.active.col}`, added: s.changes.added.map((a) => `${a.rowKey.slice(0, 8)} ${a.row.date}|${a.row.category}|${a.row.description}|${a.row.amount}`), focus: s.focus });
async function tapCell(page, rowKey, col, times = 1) {
  const loc = page.locator(`[role=row][data-row-key="${rowKey}"] [data-ssg-col-key="${col}"]`).first();
  const b = await loc.boundingBox();
  if (!b) throw new Error('no box for ' + rowKey + '/' + col);
  const vw = page.viewportSize().width;
  const x = Math.min(b.x + b.width / 2, (b.x + Math.min(b.x + b.width, vw - 12)) / 2);
  console.log(`  tap ${col} at x=${Math.round(x)} (cell ${Math.round(b.x)}..${Math.round(b.x + b.width)})`);
  for (let i = 0; i < times; i++) { await page.touchscreen.tap(x, b.y + b.height / 2); await page.waitForTimeout(times > 1 ? 120 : 50); }
}
(async () => {
  await reset('never');
  const { browser, page, logs } = await open({ mobile: true });
  const k = page.keyboard;
  // tap the "+ Add expense" button
  const add = await page.locator('[data-testid=add]').boundingBox();
  await page.touchscreen.tap(add.x + 10, add.y + 10);
  await page.waitForTimeout(400);
  console.log('after tapping Add', JSON.stringify(sum(await state(page))));
  await page.screenshot({ path: `${SHOTS}/f7-01-mobile-add.png` });
  const NEW = '__ssg_new_row__';
  // double-tap the date cell of the new row
  await tapCell(page, NEW, 'date', 2);
  await page.waitForTimeout(300);
  const s0 = await state(page);
  console.log('after double-tap date', JSON.stringify(sum(s0)));
  const editor = await page.evaluate(() => { const e = document.querySelector('.ssg-cell-editor-input, .ssg-cell-editor input'); if (!e) return null; const r = e.getBoundingClientRect(); return { type: e.type, value: e.value, x: r.x, y: r.y, w: r.width, h: r.height, fs: getComputedStyle(e).fontSize }; });
  console.log('editor', editor);
  await page.screenshot({ path: `${SHOTS}/f7-02-mobile-editing-date.png` });
  // the draft row key
  const key = s0.active?.row;
  await k.press('Escape'); // close native date editor without change (draft remains? no value written)
  // double-tap description (need horizontal scroll? Description is 3rd column)
  await page.waitForTimeout(200);
  let dk = (await state(page)).active?.row || NEW;
  const descRowKey = await page.evaluate(() => document.querySelector('[data-ssg-new-row][data-pane=center]')?.getAttribute('data-row-key'));
  console.log('new row key in DOM', descRowKey);
  await tapCell(page, descRowKey, 'category', 2);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${SHOTS}/f7-03-mobile-category.png` });
  const opts = await page.evaluate(() => [...document.querySelectorAll('[role=option]')].map((o) => { const r = o.getBoundingClientRect(); return { t: o.textContent, x: r.x, y: r.y, h: r.height }; }));
  console.log('options', JSON.stringify(opts));
  const travel = opts.find((o) => o.t.includes('Travel'));
  if (travel) await page.touchscreen.tap(travel.x + 20, travel.y + travel.h / 2);
  await page.waitForTimeout(300);
  console.log('after picking Travel', JSON.stringify(sum(await state(page))));
  const rk = await page.evaluate(() => document.querySelector('[data-ssg-new-row][data-pane=center]')?.getAttribute('data-row-key'));
  await tapCell(page, rk, 'description', 2);
  await page.waitForTimeout(300);
  await k.type('Taxi from 品川駅');
  await page.screenshot({ path: `${SHOTS}/f7-04-mobile-typing.png` });
  // swipe left to bring Amount into view, then double-tap it
  {
    const cdp0 = await page.context().newCDPSession(page);
    const y = (await page.locator(`[role=row][data-row-key="${rk}"] [data-ssg-col-key="description"]`).first().boundingBox()).y - 200;
    await cdp0.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 330, y }] });
    for (let i = 1; i <= 12; i++) await cdp0.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 330 - i * 15, y }] });
    await cdp0.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(500);
    console.log('after swipe', JSON.stringify(sum(await state(page))), 'editor value', await page.evaluate(() => document.querySelector('.ssg-cell-editor-input')?.value ?? null));
    await page.screenshot({ path: `${SHOTS}/f7-04b-after-swipe.png` });
  }
  await tapCell(page, rk, 'amount', 2);
  await page.waitForTimeout(300);
  await k.type('1880');
  await k.press('Enter');
  await page.waitForTimeout(300);
  console.log('after Enter on amount', JSON.stringify(sum(await state(page))));
  await page.screenshot({ path: `${SHOTS}/f7-05-mobile-added.png` });
  // vertical swipe a bit then check the new row/added row marker is still at the right rows
  const box = await page.locator('.ssg-scroll-container').boundingBox();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: box.x + 200, y: box.y + 200 }] });
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: box.x + 200, y: box.y + 200 + i * 20 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${SHOTS}/f7-06-mobile-after-swipe.png` });
  console.log('final', JSON.stringify(sum(await state(page))));
  printLogs(logs, (l) => l.type !== 'info' && !l.text.includes('HMR') && !l.text.includes('Fast Refresh'));
  await browser.close();
})();
