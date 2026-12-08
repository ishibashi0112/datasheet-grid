const { open } = require('./common.cjs');
(async () => {
  const { browser, page } = await open();
  await page.getByRole('button', { name: '発注先', exact: true }).click();
  await page.waitForSelector('[aria-label="発注先"] [data-row-key="sup-1"]', { timeout: 5000 });
  await page.waitForTimeout(800);
  console.log(await page.evaluate(() => [...document.querySelectorAll('[aria-label="発注先"] [data-row-key="sup-3"] [role="gridcell"]')].map((c) => c.getAttribute('data-ssg-col-key') + ':' + c.textContent)));
  console.log(await page.evaluate(() => document.querySelectorAll('[aria-label="発注先"]').length));
  await browser.close();
})();
