const { open, shot } = require('./lib.cjs');
(async () => {
  const url = process.argv[2] || 'http://localhost:5675/';
  const { browser, page, logs } = await open(url);
  await page.waitForTimeout(1500);
  await shot(page, 'smoke');
  const info = await page.evaluate(() => {
    const root = document.querySelector('.ssg-root');
    return {
      rootClass: root.className,
      bar: [...document.querySelectorAll('.ssg-bar-chip--diff, .ssg-bar-diff-nav-btn')].map(e => e.outerHTML.slice(0, 300)),
      decorations: [...document.querySelectorAll('.ssg-range-decoration')].map(e => ({ id: e.getAttribute('data-ssg-range-decoration'), cls: e.className, label: e.querySelector('.ssg-range-decoration-label')?.textContent })),
      removedRows: document.querySelectorAll('.ssg-body-row--removed').length,
      addedRows: document.querySelectorAll('.ssg-body-row--added').length,
      unsavedCells: document.querySelectorAll('.ssg-body-cell--unsaved').length,
      summary: window.__app.summary(),
      changes: (() => { const c = window.__app.grid.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, addedCount: c.addedCount, removedCount: c.removedCount, added: c.added?.length, removed: c.removed?.length }; })(),
      info: window.__app.draftInfo,
    };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
