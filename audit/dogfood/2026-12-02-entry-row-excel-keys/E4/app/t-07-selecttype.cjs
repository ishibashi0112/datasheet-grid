const { open, active, rowsLen, focusInfo } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  // 行 5 の社員 (伊藤 大輔 E005) をクリック
  const cell = page.locator('.ssg-body-row[aria-rowindex="6"] .ssg-body-cell').nth(1);
  await cell.click();
  console.log('act', JSON.stringify(await active(page)));
  await k.type('08:30');
  const ed = await page.evaluate(() => ({ val: document.querySelector('.ssg-cell-editor-input--select')?.value, hl: document.querySelector('[role=option][aria-selected=true]')?.textContent }));
  console.log('editor', ed);
  await k.press('Tab');
  console.log('row5', JSON.stringify(await page.evaluate(() => window.__e4.rows()[4])));
  // 入力行で同じ
  await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home'); await k.press('Tab');
  console.log('act', JSON.stringify(await active(page)));
  await k.type('x');
  const ed2 = await page.evaluate(() => ({ val: document.querySelector('.ssg-cell-editor-input--select')?.value, hl: document.querySelector('[role=option][aria-selected=true]')?.textContent }));
  console.log('editor new row', ed2);
  await k.press('Escape');
  console.log('after esc rows', await rowsLen(page), JSON.stringify(await active(page)), await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row')));
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
