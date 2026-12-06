const { open, BASE, clickCell, shot } = require('./helpers.cjs');
const log = (...a) => console.log(...a);
(async () => {
  {
    const { browser, page } = await open();
    await page.goto(BASE + '/?page=3');
    await page.waitForTimeout(1500);
    const r = await page.evaluate(() => {
      const g = window.__grid;
      const pageCsv = g.exportCsv({ scope: 'page' });
      const viewCsv = g.exportCsv({ scope: 'view' });
      const pd = g.getExportData({ scope: 'page' });
      return { pageLines: pageCsv.split(/\r?\n/).filter(Boolean).length, first: pageCsv.split(/\r?\n/)[1], last: pageCsv.split(/\r?\n/).filter(Boolean).slice(-1)[0], viewLines: viewCsv.split(/\r?\n/).filter(Boolean).length, pdRows: pd.rows.length };
    });
    log('export', JSON.stringify(r));
    // bar height across states
    const bh = async (l) => log(l, await page.evaluate(() => { const n = document.querySelector('nav.ssg-pager'); const bar = n.parentElement; return `bar h=${Math.round(bar.getBoundingClientRect().height)} root h=${Math.round(document.querySelector('.ssg-root').getBoundingClientRect().height)}`; }));
    await bh('page3 no active');
    await clickCell(page, 'SKU-00105', 'qty');
    await bh('page3 active D105');
    await page.evaluate(() => window.__grid.setPage(9)); await page.waitForTimeout(200);
    await bh('page10 active');
    await page.evaluate(() => window.__grid.selectRange({ start: { row: 450, col: 1 }, end: { row: 520, col: 4 } })); await page.waitForTimeout(200);
    await bh('page10 range'); log('range clamp', JSON.stringify(await page.evaluate(() => window.__grid.getSelection())));
    await shot(page, 'bar-range.png', { clip: { x: 80, y: 600, width: 1120, height: 100 } });
    await browser.close();
  }
  {
    const { browser, page } = await open();
    await page.goto(BASE + '/custom-bar?page=2');
    await page.waitForTimeout(1500);
    await page.evaluate(() => { window.__simFail = '0'; window.__simDelay = 1500; });
    await page.getByTestId('reload').click();
    await page.waitForTimeout(300);
    log('custom bar during loading:', await page.getByTestId('custom-bar').textContent());
    await page.waitForTimeout(1800);
    log('custom bar after:', await page.getByTestId('custom-bar').textContent());
    await page.getByRole('button', { name: 'Next', exact: true }).click(); await page.waitForTimeout(200);
    await page.getByLabel('Rows per page').selectOption('20'); await page.waitForTimeout(200);
    log('custom after next+size20:', await page.getByTestId('custom-page').textContent(), JSON.stringify(await page.evaluate(() => window.__grid.getPageInfo())));
    await browser.close();
  }
})();
