const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const info = await page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="2"]');
    return row?.outerHTML.slice(0, 2500);
  });
  console.log(info);
  await browser.close();
})();
