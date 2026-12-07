const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  await page.screenshot({ path: '../shots/01-initial.png' });
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-header-filter-row')];
    return rows.map((r) => ({
      role: r.getAttribute('role'), aria: r.getAttribute('aria-rowindex'), pane: r.closest('[data-pane]')?.getAttribute('data-pane'),
      cells: [...r.querySelectorAll('.ssg-header-filter-cell')].map((c) => ({
        key: c.getAttribute('data-ssg-header-filter-key'), role: c.getAttribute('role'), colindex: c.getAttribute('aria-colindex'),
        html: c.innerHTML.replace(/\s+/g, ' ').slice(0, 300),
      })),
    }));
  });
  console.log(JSON.stringify(info, null, 1));
  console.log('counts', await L.counts(page));
  console.log('handle methods', await page.evaluate(() => Object.keys(window.__grid).sort().join(',')));
  console.log(logs.join('\n'));
  await browser.close();
})();
