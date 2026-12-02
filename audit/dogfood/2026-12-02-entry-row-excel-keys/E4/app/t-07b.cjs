const { open, active, rowsLen, focusInfo } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  const cell = page.locator('.ssg-body-row[aria-rowindex="6"] .ssg-body-cell').nth(1);
  await cell.click();
  await k.type('08:30');
  await k.press('Tab');
  for (const key of ['Control+End', 'ArrowDown', 'Home', 'Tab']) {
    await k.press(key);
    console.log(key, JSON.stringify(await active(page)), await focusInfo(page));
  }
  await k.type('x');
  const ed2 = await page.evaluate(() => ({ val: document.querySelector('.ssg-cell-editor-input--select')?.value, hl: document.querySelector('[role=option][aria-selected=true]')?.textContent }));
  console.log('editor new row', ed2);
  await k.press('Tab');
  console.log('after Tab', await rowsLen(page), JSON.stringify(await active(page)), await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row')));
  await browser.close();
})();
