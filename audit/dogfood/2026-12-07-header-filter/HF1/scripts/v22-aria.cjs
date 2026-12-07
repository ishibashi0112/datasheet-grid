const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  const r = await page.evaluate(() => {
    const grid = document.querySelector('[role="grid"], [role="treegrid"]');
    const rows = [...document.querySelectorAll('[role="row"]')].slice(0, 8).map(r => `${r.className.split(' ')[0]} idx=${r.getAttribute('aria-rowindex')} cells=${r.querySelectorAll('[role="columnheader"],[role="gridcell"]').length}`);
    const hfCells = [...document.querySelectorAll('.ssg-header-filter-row [role="columnheader"]')].slice(0, 4).map(c => `colidx=${c.getAttribute('aria-colindex')} label=${c.getAttribute('aria-label')} text=${c.textContent.slice(0, 10)}`);
    return { grid: grid && `${grid.getAttribute('role')} rowcount=${grid.getAttribute('aria-rowcount')} colcount=${grid.getAttribute('aria-colcount')} label=${grid.getAttribute('aria-label')}`, rows, hfCells };
  });
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
