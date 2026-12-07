const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open({ query: '?motion=off' });
  const h = await page.evaluate(() => {
    const c = [...document.querySelectorAll('.ssg-header-cell')].find((e) => e.textContent.includes('単価') && !e.classList.contains('ssg-header-filter-cell'));
    return c.outerHTML.slice(0, 1500);
  });
  console.log(h);
  await browser.close();
})();
