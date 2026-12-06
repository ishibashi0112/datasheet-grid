const { open, shot, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  await page.evaluate(() => window.__grid.scrollToRow(509, { align: 'start' })); await page.waitForTimeout(300);
  const r = await page.evaluate(() => ({
    retiredName: document.querySelector('.ssg-body-row[data-row-key="510"] [data-ssg-col-key=name]')?.outerHTML.slice(0, 300),
    team: document.querySelector('.ssg-body-row[data-row-key="510"] [data-ssg-col-key=team]')?.outerHTML.slice(0, 300),
    activeName: document.querySelector('.ssg-body-row[data-row-key="511"] [data-ssg-col-key=name]')?.outerHTML.slice(0, 200),
  }));
  console.log(JSON.stringify(r, null, 1));
  await shot(page, 't15-top-retired');
  await browser.close();
})();
