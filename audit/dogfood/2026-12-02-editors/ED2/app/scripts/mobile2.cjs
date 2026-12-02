const { open, cell, row, editorInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/', { viewport: { width: 390, height: 844 }, touch: true, mobile: true, dsf: 2 });
  const log = (...a) => console.log(...a);
  const tap = async (loc) => { const b = await loc.boundingBox(); await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(250); };
  // single tap selects, then type starts text editor with calendar
  await tap(await cell(page, 2, 'approvedAt'));
  await page.keyboard.type('12/');
  await page.waitForTimeout(400);
  log('typed editor', JSON.stringify(await editorInfo(page)));
  const pop = page.locator('.ssg-date-editor-popover');
  log('popover box', JSON.stringify(await pop.boundingBox()));
  await page.screenshot({ path: 'shots/m-dt-typed.png' });
  await page.keyboard.type('8 10:30');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('r2 approvedAt', (await row(page, 2)).approvedAt);
  // time list via typing
  await tap(await cell(page, 3, 'time'));
  await page.keyboard.type('9');
  await page.waitForTimeout(300);
  log('time list box', JSON.stringify(await page.locator('.ssg-select-editor-popover').boundingBox()));
  await page.screenshot({ path: 'shots/m-time-typed.png' });
  const o = page.locator('.ssg-select-editor-option', { hasText: '09:30' }).first();
  if (await o.count()) await tap(o);
  await page.waitForTimeout(200);
  log('r3 time', (await row(page, 3)).time);
  // calendar tap a day on mobile
  await tap(await cell(page, 4, 'date'));
  await page.keyboard.type('1');
  await page.waitForTimeout(400);
  await page.screenshot({ path: 'shots/m-cal-typed.png' });
  const day = page.locator('.ssg-date-editor-popover [aria-label$="-15"]').first();
  log('day btn box', JSON.stringify(await day.boundingBox()));
  if (await day.count()) await tap(day);
  await page.waitForTimeout(200);
  log('r4 date', (await row(page, 4)).date);
  // native time then tap Save directly
  await tap(await cell(page, 6, 'time'));
  const b6 = await (await cell(page, 6, 'time')).boundingBox();
  await page.touchscreen.tap(b6.x + 10, b6.y + 10);
  await page.waitForTimeout(80);
  await page.touchscreen.tap(b6.x + 10, b6.y + 10);
  await page.waitForTimeout(300);
  const ed = await editorInfo(page);
  log('native?', ed.type);
  await page.evaluate(() => { const a = document.activeElement; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(a, '06:45'); a.dispatchEvent(new Event('input', { bubbles: true })); a.dispatchEvent(new Event('change', { bubbles: true })); });
  await tap(page.locator('[data-testid="save"]'));
  await page.waitForTimeout(1500);
  log('r6 time', (await row(page, 6)).time, 'status', await page.locator('[data-testid="status"]').innerText(), 'unsaved', await page.locator('[data-testid="unsaved"]').innerText());
  console.log(logs.join('\n'));
  await browser.close();
})();
