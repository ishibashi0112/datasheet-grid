const { open, rowsLen } = require('./lib.cjs');
(async () => {
  for (const focusFirst of [false, true]) {
    const { browser, page } = await open('?rows=30');
    await page.click('#btn-add'); await page.keyboard.type('h-1'); await page.keyboard.press('Tab'); await page.waitForTimeout(100);
    if (!focusFirst) { await page.click('#subject', { force: true }).catch(() => {}); }
    await page.waitForTimeout(300);
    const before = await rowsLen(page);
    // focusFirst=true: draft はグリッドにフォーカスがあるまま
    const r = await page.evaluate(async () => { const g = window.__e5.grid(); g.setActiveCell({ row: 0, col: 1 }); const sync = g.getChanges().addedCount; await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))); return { sync, later: g.getChanges().addedCount, active: g.getActiveCell() }; });
    console.log(focusFirst ? 'focus in grid' : 'after outside click (committed already?)', 'rows before', before, JSON.stringify(r), 'rows', await rowsLen(page));
    await browser.close();
  }
})();
