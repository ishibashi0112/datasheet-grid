const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('?rows=30');
  await page.click('#btn-add'); await page.waitForTimeout(150);
  const r = await page.evaluate(async () => {
    const g = window.__e5.grid(); const out = {};
    const wait = () => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    g.setActiveCell({ row: 2, col: 1 }, { scrollIntoView: true }); await wait(); out.setActiveCell = g.getActiveCell();
    g.selectRange({ start: { row: 3, col: 1 }, end: { row: 5, col: 2 } }); await wait(); out.selectRange = { active: g.getActiveCell(), sel: g.getSelection() };
    g.focusNewRow(); await wait();
    g.setActiveCell(null); await wait(); out.setActiveCellNull = g.getActiveCell();
    return out;
  });
  console.log(JSON.stringify(r));
  await browser.close();
})();
