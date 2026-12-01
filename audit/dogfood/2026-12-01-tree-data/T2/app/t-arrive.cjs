const L = require('./lib.cjs');
const keyAt = (page, idx) => page.evaluate((i) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${i}"]`)?.dataset.rowKey, idx);
(async () => {
  for (const follow of ['', 'row']) {
    const { browser, page, logs } = await L.open(`?arrive=0&fail=0&arriveTo=home${follow ? '&follow=' + follow : ''}`);
    const mitsu = await keyAt(page, 1); // ホーム/見積
    const tb = await L.toggleBox(page, mitsu);
    await page.mouse.click(tb.x, tb.y);
    await L.settle(page, 400);
    // 共有ドライブの下の行を選ぶ(新着が入るホームより下)
    const target = await page.evaluate(() => {
      const byId = new Map(window.__t2.rows().map((r) => [r.id, r]));
      const el = [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].find((e) => byId.get(e.dataset.rowKey)?.name === 'スキャン');
      return el.dataset.rowKey;
    });
    await page.evaluate((k) => window.__t2.grid().scrollToRow(window.__t2.grid().getViewRowIndex(k), { align: 'center' }), target);
    await L.settle(page, 300);
    await L.clickCell(page, target, 'owner');
    await L.settle(page, 200);
    const before = await L.activeInfo(page);
    for (let i = 0; i < 3; i++) {
      await page.click('[data-testid=add-one]');
      await L.settle(page, 250);
    }
    const after = await L.activeInfo(page);
    const v = await L.verify(page, {}, `arrive x3 follow=${follow || 'position'}`);
    const homeKids = await page.evaluate(() => {
      const rows = window.__t2.rows();
      const home = rows.find((r) => r.name === 'ホーム' && r.parentId === null);
      const kids = rows.filter((r) => r.parentId === home.id);
      return kids.slice(-4).map((k) => k.name);
    });
    console.log('ホーム last kids', homeKids.join(', '));
    console.log(`follow=${follow || 'position'} active before key=${before.key} row=${before.ac.row} / after key=${after.key} row=${after.ac.row}`);
    console.log('見積 open?', await page.evaluate((k) => document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`)?.getAttribute('aria-expanded'), mitsu));
    console.log('status', await page.evaluate(() => document.querySelector('[data-testid=status]').textContent));
    await L.shot(page, 'arrive-' + (follow || 'position'));
    console.log('LOGS\n' + logs.join('\n'));
    await browser.close();
  }
})();
