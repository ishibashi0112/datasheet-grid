const { open, counts, filters, filterInput } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const mark = async (m) => { await page.evaluate((m) => console.log('MARK ' + m), m); };
  await page.getByRole('button', { name: '件数: 3 未満 または 20 以上' }).click();
  await page.waitForTimeout(500);
  await mark('after applyState second');
  await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="count"] .ssg-header-filter-summary').click();
  await page.waitForTimeout(700);
  await mark('after summary click (popover open)');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await mark('after Esc');
  await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="count"] .ssg-header-filter-clear').click();
  await page.waitForTimeout(500);
  await mark('after ×');
  // 列の「区分」ボタン(選ぶ型)を押す → popover
  await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="category"] .ssg-header-filter-summary').click();
  await page.waitForTimeout(700);
  await mark('after category button');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  await mark('after Esc 2');
  console.log(logs.filter((l) => !l.includes('[vite]')).map((l) => l.split('\n')[0].slice(0, 220)).join('\n'));
  await browser.close();
})();
