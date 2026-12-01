const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0');
  const input = page.getByPlaceholder('グローバルフィルター');
  await input.click();
  await page.keyboard.type('議事録', { delay: 120 });
  await page.waitForTimeout(4000);
  const res = await page.evaluate(() => {
    const g = window.__t2.grid();
    const exp = window.__expected().out;
    const rc = document.querySelector('.ssg-scroll-container').getAttribute('aria-rowcount');
    const gaps = [];
    let prev = -1;
    let missing = 0;
    for (const e of exp) {
      const vi = g.getViewRowIndex(e.id);
      if (vi < 0) { missing++; continue; }
      if (vi !== prev + 1 && gaps.length < 10) gaps.push({ after: prev, at: vi, id: e.id });
      prev = vi;
    }
    return { rc, expLen: exp.length, missing, gaps, last: prev };
  });
  console.log(JSON.stringify(res, null, 1));
  if (res.gaps.length) {
    const g0 = res.gaps[0];
    await page.evaluate((i) => window.__t2.grid().scrollToRow(i, { align: 'start' }), Math.max(0, g0.after - 2));
    await L.settle(page, 300);
    const rows = await page.evaluate(() => {
      const byId = new Map(window.__t2.rows().map((r) => [r.id, r]));
      return [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 12).map((el) => {
        const r = byId.get(el.dataset.rowKey);
        return `${el.dataset.rowIndex} ${el.dataset.rowKey} L${el.getAttribute('aria-level')} ${r && r.name} parent=${r && r.parentId} kind=${r && r.kind} ${el.className}`;
      });
    });
    console.log(rows.join('\n'));
    await L.shot(page, 'filter-gap');
  }
  await browser.close();
})();
