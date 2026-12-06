const P = require('./pglib.cjs');
(async () => {
  const which = process.argv[2];
  const port = Number(process.argv[3] || 5686);
  const q = process.argv[4] || '';
  const { browser, page, msgs } = await P.open(port, which, { query: q });
  await page.waitForTimeout(1000);
  const H = (fn, a) => page.evaluate(fn, a);
  if (which === 'min-group') {
    for (const p of [0, 1, 3]) {
      await H((p) => window.__min.setPage(p), p);
      await page.waitForTimeout(300);
      const rows = await H(() => [...document.querySelectorAll('[data-pane="left"].ssg-body-row')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((r) => {
        const c = document.querySelector(`[data-pane="center"].ssg-body-row[data-row-index="${r.getAttribute('data-row-index')}"]`);
        return `${r.textContent}|aria=${r.getAttribute('aria-rowindex')}|${c?.textContent?.slice(0, 14)}`;
      }));
      console.log('page', p + 1, rows.slice(0, 12).join('  /  '));
      if (p === 1) await page.screenshot({ path: '../shots/min-group-p2.png' });
    }
  }
  if (which === 'min-ssrm') {
    await page.waitForTimeout(500);
    console.log('getRowCounts', await H(() => window.__min.getRowCounts()), 'pageInfo', await H(() => window.__min.getPageInfo?.()));
    console.log('bars', await H(() => [...document.querySelectorAll('.ssg-bar-chip')].slice(0, 3).map((e) => e.textContent)));
  }
  if (which === 'min-init') {
    await page.waitForTimeout(-500 + 300);
    console.log('during loading getState().page =', await H(() => window.__min.getState().page), 'getPageInfo =', JSON.stringify(await H(() => window.__min.getPageInfo())));
    await page.waitForTimeout(2000);
    console.log('after load getState().page =', await H(() => window.__min.getState().page), JSON.stringify(await H(() => window.__min.getPageInfo())));
    console.log('log', JSON.stringify(await H(() => window.__minLog)));
  }
  console.log(msgs);
  await browser.close();
})();
