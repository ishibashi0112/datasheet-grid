const { open, cell, row, editorInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/', { viewport: { width: 390, height: 844 }, touch: true, mobile: true, dsf: 2 });
  const log = (...a) => console.log(...a);
  log('pointer coarse', await page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'hover none', await page.evaluate(() => matchMedia('(hover: none)').matches));
  await page.screenshot({ path: 'shots/m-initial.png' });
  const dtap = async (loc) => {
    const box = await loc.boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(80);
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(400);
  };
  // date
  await dtap(await cell(page, 1, 'date'));
  log('date dbl-tap editor', JSON.stringify(await editorInfo(page)), 'popover', await page.locator('.ssg-date-editor-popover').count());
  await page.screenshot({ path: 'shots/m-date.png' });
  const ae = await editorInfo(page);
  if (ae && ae.type === 'date') {
    await page.evaluate(() => { const a = document.activeElement; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(a, '2026-12-01'); a.dispatchEvent(new Event('input', { bubbles: true })); a.dispatchEvent(new Event('change', { bubbles: true })); });
  }
  // tap another cell to commit
  await page.touchscreen.tap(200, 400);
  await page.waitForTimeout(300);
  log('date after', (await row(page, 1)).date);
  await page.evaluate(() => window.__grid.scrollToCell ? 0 : 0);
  // time
  const tcell = await cell(page, 2, 'time');
  await dtap(tcell);
  log('time dbl-tap editor', JSON.stringify(await editorInfo(page)), 'list', await page.locator('.ssg-select-editor-popover').count());
  await page.screenshot({ path: 'shots/m-time.png' });
  const te = await editorInfo(page);
  if (te && te.type === 'time') {
    await page.evaluate(() => { const a = document.activeElement; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(a, '14:20'); a.dispatchEvent(new Event('input', { bubbles: true })); a.dispatchEvent(new Event('change', { bubbles: true })); });
  }
  await page.touchscreen.tap(200, 450);
  await page.waitForTimeout(300);
  log('time after', (await row(page, 2)).time);
  // datetime
  const dcell = await cell(page, 3, 'approvedAt');
  await dtap(dcell);
  log('datetime dbl-tap editor', JSON.stringify(await editorInfo(page)));
  await page.screenshot({ path: 'shots/m-datetime.png' });
  const de = await editorInfo(page);
  if (de && de.type === 'datetime-local') {
    await page.evaluate(() => { const a = document.activeElement; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(a, '2026-12-03T08:05'); a.dispatchEvent(new Event('input', { bubbles: true })); a.dispatchEvent(new Event('change', { bubbles: true })); });
  }
  await page.evaluate(() => window.__grid.revealRow(3, { columnKey: 'memo' }));
  await page.waitForTimeout(200);
  const mc = await cell(page, 5, 'memo');
  const mb = await mc.boundingBox();
  await page.touchscreen.tap(mb.x + 10, mb.y + 10);
  await page.waitForTimeout(300);
  log('datetime after', (await row(page, 3)).approvedAt);
  // multi
  const tg = await cell(page, 4, 'tags');
  await dtap(tg);
  log('tags dbl-tap editor', JSON.stringify(await editorInfo(page)), 'list', await page.locator('.ssg-select-editor-popover').count());
  const opt = page.locator('.ssg-select-editor-option').first();
  log('option height', (await opt.boundingBox())?.height);
  await page.screenshot({ path: 'shots/m-tags.png' });
  const ob = await page.locator('.ssg-select-editor-option', { hasText: 'Urgent' }).boundingBox();
  if (ob) await page.touchscreen.tap(ob.x + 20, ob.y + ob.height / 2);
  await page.waitForTimeout(200);
  log('tags editor still open', await page.locator('.ssg-select-editor-popover').count(), 'row', JSON.stringify((await row(page, 4)).tags));
  await page.touchscreen.tap(30, 30);
  await page.waitForTimeout(300);
  log('tags after tap outside', JSON.stringify((await row(page, 4)).tags));
  // attendees search
  const at = await cell(page, 5, 'attendees');
  await dtap(at);
  log('attendees dbl-tap editor', JSON.stringify(await editorInfo(page)));
  await page.screenshot({ path: 'shots/m-attendees.png' });
  await page.keyboard.type('ito');
  await page.waitForTimeout(250);
  const o2 = await page.locator('.ssg-select-editor-option').first().boundingBox();
  if (o2) await page.touchscreen.tap(o2.x + 20, o2.y + o2.height / 2);
  await page.waitForTimeout(200);
  await page.screenshot({ path: 'shots/m-attendees2.png' });
  await page.touchscreen.tap(30, 30);
  await page.waitForTimeout(300);
  log('attendees after', JSON.stringify((await row(page, 5)).attendees));
  console.log(logs.join('\n'));
  await browser.close();
})();
