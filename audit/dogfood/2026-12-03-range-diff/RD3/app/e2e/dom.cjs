const { open, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open({ query: '?rows=2000' });
  await sleep(500);
  await page.click('[data-testid=import-sample]');
  await sleep(1500);
  const html = await page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row');
    const removed = document.querySelector('.ssg-body-row--removed');
    const rh = document.querySelector('.ssg-row-header-cell--removed');
    return { row: row?.outerHTML.slice(0, 1500), removed: removed?.outerHTML.slice(0, 1500), rh: rh?.outerHTML, bar: document.querySelector('.ssg-bar-chip--diff')?.parentElement?.outerHTML.slice(0, 2500) };
  });
  console.log(JSON.stringify(html, null, 1));
  await browser.close();
})();
