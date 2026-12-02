const L = require('./lib.cjs');
(async () => {
  for (const follow of ['', 'row']) {
    const { browser, page, logs } = await L.open('?arrive=0&reveal=only' + (follow ? '&follow=' + follow : ''));
    // 「写真」(プロジェクトより下の一番上の行)をクリックしてアクティブに
    const photos = await page.evaluate(() => window.__t2.rows().find((r) => r.name === '写真' && r.parentId === null).id);
    await page.evaluate((k) => window.__t2.grid().scrollToRow(window.__t2.grid().getViewRowIndex(k), { align: 'center' }), photos);
    await L.settle(page, 300);
    await L.clickCell(page, photos, 'size');
    await L.settle(page, 200);
    const before = await L.activeInfo(page);
    await page.click('[data-testid=reveal]');
    await L.settle(page, 800);
    const res = await page.evaluate(() => {
      const el = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="deep-file"]');
      const sc = document.querySelector('.ssg-scroll-container').getBoundingClientRect();
      const r = el && el.getBoundingClientRect();
      return { rendered: !!el, inView: !!r && r.top >= sc.top + 30 && r.bottom <= sc.bottom - 30, top: r && Math.round(r.top), scTop: Math.round(sc.top), scBottom: Math.round(sc.bottom), viewIndex: window.__t2.grid().getViewRowIndex('deep-file'), range: window.__t2.grid().getVisibleRowRange() };
    });
    const after = await L.activeInfo(page);
    console.log(`follow=${follow || 'position'} active before ${before.key}@${before.ac.row} after ${after.key}@${after.ac && after.ac.row}`, JSON.stringify(res));
    await L.shot(page, 'reveal-with-active-' + (follow || 'position'));
    console.log(logs.join('\n'));
    await browser.close();
  }
})();
