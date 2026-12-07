const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('/orders');
  await page.evaluate(() => window.__hf2.grid.openFilterManager());
  await page.waitForTimeout(800);
  await page.getByRole('tab', { name: 'Columns' }).click();
  await page.waitForTimeout(500);
  console.log(await page.evaluate(() => { const l = [...document.querySelectorAll('.ssg-chooser-label')].find((e) => e.textContent === 'Region'); return l.closest('[role], li, div').outerHTML.slice(0, 900); }));
  await browser.close();
})();
