const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('');
  console.log(await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('.ssg-header-filter-cell')].filter((c) => c.querySelector('select')).map((c) => [c.getAttribute('data-ssg-header-filter-key'), [...c.querySelector('select').options].map((o) => `${o.value}:${o.text}`).join(' | ')]))));
  await browser.close();
})();
