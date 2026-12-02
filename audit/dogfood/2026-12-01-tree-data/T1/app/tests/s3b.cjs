const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open();
  const cls = (k, c) => page.evaluate(([k, c]) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"] [data-ssg-col-key="${c}"]`).className, [k, c]);
  console.log('前', await cls('sales-d1-s1', 'budget'), '|', await cls('sales-d1-s1', 'rate'));
  await L.clickCell(page, 'sales-d1-s1', 'budget');
  console.log('押した後', await cls('sales-d1-s1', 'budget'), '|', await cls('sales-d1-s1', 'rate'));
  await L.clickCell(page, 'sales-d1-s1', 'rate');
  console.log('消化率を押した後', await cls('sales-d1-s1', 'rate'));
  await browser.close();
})();
