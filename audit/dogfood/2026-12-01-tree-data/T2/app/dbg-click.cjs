const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0&fail=0&arriveTo=home');
  const target = await page.evaluate(() => {
    const byId = new Map(window.__t2.rows().map((r) => [r.id, r]));
    const el = [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].find((e) => byId.get(e.dataset.rowKey)?.name === 'スキャン');
    return el.dataset.rowKey;
  });
  const b = await L.rowBox(page, target, 'owner');
  console.log(target, JSON.stringify(b));
  await L.clickCell(page, target, 'owner');
  await L.settle(page, 200);
  console.log(JSON.stringify(await L.activeInfo(page)));
  await L.shot(page, 'dbg-click');
  await browser.close();
})();
