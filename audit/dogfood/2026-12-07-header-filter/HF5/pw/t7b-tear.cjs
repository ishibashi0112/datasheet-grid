// EFFECT_RELAY_TEAR を出す操作を探す
const { open, counts, filters, filterInput } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const mark = async (m) => { await page.evaluate((m) => console.log('MARK ' + m), m); };
  await mark('start');
  await page.getByRole('button', { name: '件数: 3 未満 または 20 以上' }).click();
  await page.waitForTimeout(500);
  await mark('after applyState second');
  await page.getByRole('button', { name: '条件をすべて外す' }).click();
  await page.waitForTimeout(500);
  await mark('after clear all (applyState)');
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.type('佐藤');
  await page.waitForTimeout(500);
  await mark('after typing staff');
  await page.getByRole('button', { name: '条件をすべて外す' }).click();
  await page.waitForTimeout(500);
  await mark('after clear all 2');
  await page.getByRole('button', { name: '件数: 3 未満 または 20 以上' }).click();
  await page.waitForTimeout(500);
  await mark('after applyState second 2');
  await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="count"] .ssg-header-filter-clear').click();
  await page.waitForTimeout(500);
  await mark('after ×');
  console.log(logs.filter((l) => !l.includes('[vite]')).map((l) => l.split('\n')[0].slice(0, 200)).join('\n'));
  await browser.close();
})();
