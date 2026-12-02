const { open } = require('./lib');
(async () => {
  const { browser, page } = await open({});
  console.log(await page.evaluate(() => document.querySelector('[role=row][data-row-key="exp-00002"] [role=rowheader]')?.outerHTML));
  console.log(await page.evaluate(() => document.querySelector('.ssg-bottom-bar, [class*="bar"]')?.className));
  console.log(await page.evaluate(() => [...new Set([...document.querySelectorAll('[class*=ssg-]')].flatMap((e) => [...e.classList]).filter((c) => c.startsWith('ssg-')))].join(' ')));
  await browser.close();
})();
