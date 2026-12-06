const { open, waitLoaded } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  await page.goto('http://localhost:5681/');
  await waitLoaded(page);
  const html = await page.evaluate(() => {
    const row = document.querySelector('[data-row-key="JO-00002"]');
    return [...document.querySelectorAll('[data-row-key="JO-00002"]')].map((r) => r.outerHTML.slice(0, 1500)).join('\n\n');
  });
  console.log(html);
  const pager = await page.evaluate(() => document.querySelector('.ssg-pager').outerHTML);
  console.log(pager);
  const bar = await page.evaluate(() => document.querySelector('.ssg-pager').parentElement.outerHTML.slice(0, 2500));
  console.log(bar);
  await browser.close();
})();
