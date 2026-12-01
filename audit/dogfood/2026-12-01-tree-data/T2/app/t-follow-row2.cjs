const L = require('./lib.cjs');
const exp = (page, k) => page.evaluate((key) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${key}"]`)?.getAttribute('aria-expanded'), k);
(async () => {
  for (const follow of ['', 'row']) {
    const { browser, page, logs } = await L.open('?arrive=0' + (follow ? '&follow=' + follow : ''));
    const keys = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 12).map((e) => e.dataset.rowKey));
    const mitsu = keys[1];
    const target = keys[5];
    await L.clickCell(page, target, 'owner');
    await L.settle(page, 200);
    const b = await L.activeInfo(page);
    const log = [`before ${b.key}@${b.ac.row} mitsu=${await exp(page, mitsu)}`];
    for (let i = 0; i < 4; i++) {
      const tb = await L.toggleBox(page, mitsu);
      await page.mouse.click(tb.x, tb.y);
      await L.settle(page, 700);
      const a = await L.activeInfo(page);
      const pos = await page.evaluate((k) => window.__t2.grid().getViewRowIndex(k), target);
      log.push(`click${i + 1}: mitsu=${await exp(page, mitsu)} active=${a.key}@${a.ac && a.ac.row} (target now @${pos})`);
    }
    console.log(`follow=${follow || 'position'}: ` + log.join(' | '));
    console.log(logs.join('\n'));
    await browser.close();
  }
})();
