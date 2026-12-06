const { open, BASE } = require('./helpers.cjs');
(async () => {
  const { browser, page } = await open();
  await page.goto(BASE + '/');
  await page.waitForTimeout(1500);
  const out = [];
  for (const [p, size, sel] of [[0, 50, null], [0, 50, [0, 3]], [1, 50, null], [2, 50, null], [0, 100, [0, 3]], [0, 100, null], [9, 50, null], [19, 100, null]]) {
    await page.evaluate(({ p, size, sel }) => { const g = window.__grid; g.setPageSize(size); g.setPage(p); if (sel) g.selectCell(g.getPageInfo().firstRow + sel[0], sel[1]); else g.clearSelection?.(); }, { p, size, sel });
    await page.waitForTimeout(200);
    out.push(await page.evaluate(() => { const n = document.querySelector('nav.ssg-pager'); const bar = n.parentElement; return `${document.querySelector('.ssg-pager-range').textContent} active=${JSON.stringify(window.__grid.getActiveCell())} bar=${Math.round(bar.getBoundingClientRect().height)} root=${Math.round(document.querySelector('.ssg-root').getBoundingClientRect().height)}`; }));
  }
  console.log(out.join('\n'));
  await browser.close();
})();
