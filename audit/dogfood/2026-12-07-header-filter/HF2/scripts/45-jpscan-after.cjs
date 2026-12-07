const { open, field } = require('./lib.cjs');
const jpscan = require('./jpscan.cjs');
(async () => {
  const { browser, page } = await open('/orders');
  await page.getByLabel('Condition buttons').check();
  await page.waitForTimeout(400);
  await field(page, 'customer').locator('input').click();
  await page.keyboard.type('acme'); await page.keyboard.press('Enter');
  await field(page, 'orderedAt').locator('input').click();
  await page.keyboard.press('Control+A'); await page.keyboard.type('zz');
  await page.waitForTimeout(500);
  await field(page, 'orderedAt').locator('input').hover(); await page.waitForTimeout(900);
  await jpscan(page, 'after typing + invalid + ops');
  await field(page, 'orderNo').locator('.ssg-header-filter-operator').hover(); await page.waitForTimeout(900);
  await jpscan(page, 'operator tooltip');
  console.log('live regions:', await page.evaluate(() => [...document.querySelectorAll('[aria-live]')].map((e) => e.getAttribute('aria-live') + ':' + e.textContent).join(' | ')));
  console.log('select options:', await page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-operator select')].map((s) => [...s.options].map((o) => o.textContent).join(',')).join(' || ')));
  await browser.close();
})();
