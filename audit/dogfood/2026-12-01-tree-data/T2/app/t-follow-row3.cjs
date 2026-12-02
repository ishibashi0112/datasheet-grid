const L = require('./lib.cjs');
(async () => {
  for (const q of ['?arrive=0&follow=row&n=3000', '?arrive=0&follow=row&noagg=1', '?arrive=0&follow=row&stable=1']) {
    const { browser, page, logs } = await L.open(q);
    const keys = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 12).map((e) => [e.dataset.rowKey, e.getAttribute('aria-expanded')]));
    const fi = keys.findIndex((k, i) => i > 0 && k[1] === 'false');
    const folder = keys[fi][0];
    const target = keys[fi + 2][0];
    await L.clickCell(page, target, 'owner');
    await L.settle(page, 200);
    const b = await L.activeInfo(page);
    const tb = await L.toggleBox(page, folder);
    await page.mouse.click(tb.x, tb.y);
    await L.settle(page, 600);
    const a = await L.activeInfo(page);
    const pos = await page.evaluate((k) => window.__t2.grid().getViewRowIndex(k), target);
    console.log(`${q}: before ${b.key}@${b.ac.row} after ${a.key}@${a.ac && a.ac.row} (target now @${pos})`);
    await browser.close();
  }
})();
