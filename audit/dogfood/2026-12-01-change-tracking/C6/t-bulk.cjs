// applyRows(関数の形)で約 8.3 万行の単価を一括で上げる → 印・件数・getChanges・Ctrl+Z
const L = require('./lib.cjs');
const { launch, cell, mod, installProbe, waitRowsCommit, rowsCount, checkMarks } = L;
const track = process.argv[2] ?? '1';
(async () => {
  const { browser, page, logs } = await launch(`http://localhost:5626/?track=${track}&stable=1`);
  await installProbe(page);
  let c = await rowsCount(page);
  await page.evaluate(() => { window.__probe.keyAt = performance.now(); });
  await page.getByRole('button', { name: '大阪梅田店を 5% 値上げ' }).click();
  const r = await waitRowsCommit(page, c, 'pointerAt');
  await page.waitForTimeout(800);
  const out = { track, bulk: r, toast: await page.getByTestId('toast').textContent() };
  if (track === '1') {
    out.summary = await page.evaluate(() => window.__c6.summary);
    out.marks = await checkMarks(page);
    out.getChanges = await page.evaluate(() => { const s = performance.now(); const ch = window.__c6.grid.getChanges(); return { ms: Math.round(performance.now() - s), rows: ch.rowCount, sample: ch.rows[0] && { k: ch.rows[0].rowKey, cols: ch.rows[0].columnKeys, now: ch.rows[0].row.price, was: ch.rows[0].original.price } }; });
    await cell(page, 1000001, 'qty').click();
    c = await rowsCount(page);
    await page.keyboard.press(`${mod}+z`);
    out.undo = await waitRowsCommit(page, c);
    await page.waitForTimeout(500);
    out.afterUndo = await page.evaluate(() => window.__c6.summary);
  }
  out.logs = logs;
  console.log(JSON.stringify(out));
  await browser.close();
})();
