const path = require('path');
const { open, state, clickCell, logSince } = require('./lib.cjs');
(async () => {
  for (const [label, opts] of [['candidate nospan', { query: '?nospan=1' }], ['1.15.0 nospan', { query: '?nospan=1', dist: path.resolve(__dirname, '../../app115/dist') }], ['candidate span', {}]]) {
    const { browser, page } = await open(opts);
    await clickCell(page, 5, 'active');
    await clickCell(page, 12, 'active', ['Shift']);
    await page.keyboard.press('Control+x'); await page.waitForTimeout(200);
    await clickCell(page, 1, 'active');
    await page.keyboard.press('Control+v'); await page.waitForTimeout(400);
    const l = await logSince(page, 0);
    const skipped = await page.evaluate(() => window.__pasteSkipped.map((p) => p.cells.map((c) => `${String(c.rowKey)}:${c.columnKey}:${c.reason}`)));
    const canUndo = await page.evaluate(() => [window.__grid.canUndo?.(), window.__grid.getChanges().rowCount]);
    console.log(label, JSON.stringify(l.map((e) => ({ n: e.n, ids: e.ids, fields: e.fields }))), JSON.stringify(skipped), 'canUndo/changes', JSON.stringify(canUndo));
    await browser.close();
  }
})();
