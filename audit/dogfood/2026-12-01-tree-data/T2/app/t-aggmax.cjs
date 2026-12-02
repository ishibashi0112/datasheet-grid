const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0&aggmax=fn');
  await L.verify(page, {}, 'aggmax fn');
  const txt = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 3).map((e) => e.querySelector('[data-ssg-col-key="modifiedAt"]').innerHTML));
  console.log(txt.join('\n'));
  console.log('total row', await page.evaluate(() => document.querySelector('[class*=total] [data-ssg-col-key="modifiedAt"], .ssg-total-row [data-ssg-col-key="modifiedAt"]')?.textContent));
  await page.screenshot({ path: L.SHOTS + '/aggmax-fn.png', clip: { x: 0, y: 110, width: 950, height: 200 } });
  console.log(logs.join('\n'));
  await browser.close();
})();
