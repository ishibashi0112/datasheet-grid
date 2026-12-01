const { open, checkMarks, cell } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
(async () => {
  for (const echo of ['1', '0']) {
    const { browser, page, logs } = await open(BASE + `?auto=0&fail=0&group=0&mode=applyRows&overlay=1&latency=1600,1600&echo=${echo}`);
    const ev = (fn, a) => page.evaluate(fn, a);
    const ch = () => ev(() => window.__c2.grid().getChanges().rows.map(r => `${r.rowKey}:${r.columnKeys.map(c => c + '=' + r.row[c] + '<-' + r.original[c]).join('+')}`).join(' '));
    const c = await cell(page, 'TK1-P010000', 'countQty');
    await c.click(); await page.keyboard.type('10'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    await page.getByRole('button', { name: /保存\(/ }).click();
    await page.waitForTimeout(100);
    await (await cell(page, 'TK1-P010003', 'name')).click();
    await page.keyboard.press('Control+z'); // 送ったセルを元に戻す(エコーの前)
    await page.waitForTimeout(150);
    out(`echo=${echo} after undo during wait:`, JSON.stringify(await c.textContent()), await ch());
    await page.waitForTimeout(2000);
    out(`echo=${echo} after save:`, JSON.stringify(await c.textContent()), await ch(), 'server', await ev(() => window.__c2.server.rows.get('TK1-P010000').countQty));
    await browser.close();
  }
})();
