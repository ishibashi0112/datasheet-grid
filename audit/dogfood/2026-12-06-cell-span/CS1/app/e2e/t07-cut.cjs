const { open, pt, state, shot, clickCell, logSince, logLen } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pr = (...a) => console.log(...a.map((x) => typeof x === 'string' ? x : JSON.stringify(x)));
  const skipped = (from) => page.evaluate((from) => window.__pasteSkipped.slice(from).map((p) => p.cells.length + ' cells: ' + p.cells.slice(0, 4).map((c) => `${String(c.rowKey)}:${c.columnKey}:${c.reason}:${c.text}`).join(' ')), from);
  const nSkip = () => page.evaluate(() => window.__pasteSkipped.length);
  const undo = async () => { await page.keyboard.press('Control+z'); await page.waitForTimeout(300); };
  const idsSummary = (ids) => ids.length > 8 ? `${ids.length} rows ${ids[0]}..${ids.at(-1)}` : ids.join(',');
  const clip = () => page.evaluate(() => navigator.clipboard.readText());
  async function cutPaste(label, from, to) {
    const n = await logLen(page); const s = await nSkip();
    await clickCell(page, from[0], from[1]);
    await page.keyboard.press('Control+x'); await page.waitForTimeout(200);
    const c = await clip();
    await clickCell(page, to[0], to[1]);
    await page.keyboard.press('Control+v'); await page.waitForTimeout(400);
    const l = await logSince(page, n);
    pr(label, 'clip lines', c.split('\n').length, JSON.stringify(c.slice(0, 40)), 'writes', l.map((e) => ({ n: e.n, fields: e.fields, ids: idsSummary(e.ids), sample: e.sample.slice(0, 2) })), 'skipped', await skipped(s));
    return l;
  }
  await cutPaste('X1 チーム結合(第一) → チーム結合(第二)', [10, 'team'], [50, 'team']);
  await page.evaluate(() => window.__grid.scrollToRow(0)); await page.waitForTimeout(200);
  await shot(page, 't07-X1');
  await undo();
  await cutPaste('X2 メモ(行 6)→ メモ(行 2)', [6, 'memo'], [2, 'memo']);
  await undo();
  await cutPaste('X3 部署結合(営業部)→ メモ 行 1', [10, 'dept'], [1, 'memo']);
  await undo();
  await cutPaste('X4 在籍結合(5..12)→ 在籍(1..3)', [7, 'active'], [2, 'active']);
  await undo();
  await cutPaste('X5 メモ(行 7)→ チーム結合', [7, 'memo'], [10, 'team']);
  await undo();
  const ch = await page.evaluate(() => window.__grid.getChanges().rowCount);
  pr('changes after undos', ch);
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
