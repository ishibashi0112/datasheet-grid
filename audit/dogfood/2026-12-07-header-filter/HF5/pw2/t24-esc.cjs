const { open, filters, filterInput, activeCell } = require('../pw/lib.cjs');
(async () => {
  const { browser, page } = await open(process.argv[2] || '');
  const out = [];
  const inp = await filterInput(page, 'count');
  await inp.click(); await page.keyboard.type('>=10'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  await page.keyboard.press('Control+a'); await page.keyboard.type('5..'); await page.waitForTimeout(100);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  out.push(`有効な打ちかけ(100ms)で Esc: 欄=${await inp.inputValue()} face=${await page.locator('[data-ssg-header-filter-key="count"] .ssg-header-filter-operator-face').innerText()} f=${JSON.stringify((await filters(page)).columnFilters.count.condition)} focus=${await page.evaluate(() => document.activeElement.className.split(' ')[0])} active=${JSON.stringify(await activeCell(page))}`);
  await inp.click(); await page.keyboard.press('Control+a'); await page.keyboard.type('>>'); await page.waitForTimeout(400);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  out.push(`読めない式で Esc: 欄=${await inp.inputValue()} invalid=${await inp.evaluate((e) => e.classList.contains('ssg-header-filter-input--invalid'))} f=${JSON.stringify((await filters(page)).columnFilters.count.condition)}`);
  console.log(out.join('\n'));
  await browser.close();
})();
