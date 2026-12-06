const { open, waitLoaded } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  await page.goto('http://localhost:5681/');
  await waitLoaded(page);
  console.log(await page.evaluate(() => { const h = [...document.querySelectorAll('[role="columnheader"]')].find((e) => e.textContent.includes('数量')); const r = h.getBoundingClientRect(); return JSON.stringify(r) + '\n' + h.outerHTML; }));
  await browser.close();
})();
