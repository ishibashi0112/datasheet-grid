const { open, BASE } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.goto(BASE + '/employees');
  await page.waitForTimeout(4000);
  await page.screenshot({ path: 'shots/01-no-feature.png' });
  console.log(logs.join('\n'));
  console.log('group cells:', await page.locator('.ssg-col-group-cell').count());
  await browser.close();
})();
