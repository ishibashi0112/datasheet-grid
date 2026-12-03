const { open, cell, row, editorInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const log = (...a) => console.log(...a);
  await (await cell(page, 4, 'approvedAt')).click();
  log('row4 before', (await row(page, 4)).approvedAt);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.ssg-date-editor-popover');
  const pop = page.locator('.ssg-date-editor-popover');
  const ti = pop.locator('input');
  log('time input', JSON.stringify(await ti.evaluate((e) => ({ type: e.type, value: e.value, label: e.getAttribute('aria-label'), inputmode: e.inputMode }))));
  await pop.locator('[aria-label="2026-12-20"]').click();
  await page.waitForTimeout(150);
  log('after day click editor value', (await page.locator('.ssg-cell-editor-input--date-time').inputValue()), 'row', (await row(page, 4)).approvedAt, 'active', JSON.stringify(await editorInfo(page)));
  await ti.click();
  await page.keyboard.press('Control+A');
  await page.keyboard.type('1830');
  log('after time typed, cell input', await page.locator('.ssg-cell-editor-input--date-time').inputValue());
  await page.keyboard.press('ArrowUp');
  log('after ArrowUp in time input', await ti.inputValue(), '| cell input', await page.locator('.ssg-cell-editor-input--date-time').inputValue());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  log('row4 after', (await row(page, 4)).approvedAt);
  await page.screenshot({ path: 'shots/dt-after.png', clip: { x: 600, y: 150, width: 680, height: 400 } });
  // time only / date only / empty cell
  const cases = [[4, '13:15'], [4, '12/5'], [4, '2026-12-07 7pm'], [4, '2026年12月8日 9時'], [4, '12/9T10:00'], [3, '8:00'], [4, 'xyz'], [4, '']];
  for (const [id, t] of cases) {
    await (await cell(page, id, 'approvedAt')).click();
    const b = (await row(page, id)).approvedAt;
    await page.keyboard.press('F2');
    await page.keyboard.press('Control+A');
    if (t) await page.keyboard.type(t); else await page.keyboard.press('Backspace');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
    const ed = await editorInfo(page);
    const still = ed && (ed.tag === 'INPUT');
    let msg = still ? (await pop.innerText()).split('\n')[0] : '';
    log(`#${id}`, JSON.stringify(b), JSON.stringify(t), '->', JSON.stringify((await row(page, id)).approvedAt), still ? 'STILL EDITING ' + msg : '');
    if (still) await page.keyboard.press('Escape');
  }
  // ArrowUp / Down on cell input
  await (await cell(page, 4, 'approvedAt')).click();
  await page.keyboard.press('Enter');
  const v0 = await page.locator('.ssg-cell-editor-input--date-time').inputValue();
  await page.keyboard.press('ArrowUp');
  const v1 = await page.locator('.ssg-cell-editor-input--date-time').inputValue();
  await page.keyboard.press('Escape');
  log('cell input ArrowUp', v0, '->', v1);
  // copy datetime cell
  await (await cell(page, 4, 'approvedAt')).click();
  await page.keyboard.press('Control+c');
  log('clipboard', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  log(logs.join('\n'));
  await browser.close();
})();
