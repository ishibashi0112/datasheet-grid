// 100 万行の表で 1 万行 × 10 列 = 10 万セルを貼った後の getChanges / markChangesSaved / revertChanges
const L = require('./lib.cjs');
const { launch, cell, mod, installProbe, waitRowsCommit, rowsCount, heap } = L;
const track = process.argv[2] ?? '1', nRows = +(process.argv[3] ?? 10000);
(async () => {
  const { browser, page, logs } = await launch(`http://localhost:5626/?track=${track}`);
  await installProbe(page);
  await page.waitForTimeout(1000);
  const out = { track, heap0: await heap(page) };
  await page.evaluate((n) => navigator.clipboard.writeText(Array.from({ length: n }, (_, i) => [100 + i, 10 + i, 1, 5, 2, 3, 7, 1.5, `L-${9000 + i}`, '高'].join('\t')).join('\n')), nRows);
  await cell(page, 1000000, 'cost').scrollIntoViewIfNeeded();
  await cell(page, 1000000, 'cost').click();
  let c = await rowsCount(page);
  await page.keyboard.press(`${mod}+v`);
  out.paste = await waitRowsCommit(page, c);
  await page.waitForTimeout(800);
  out.heapAfter = await heap(page);
  if (track === '1') {
    out.summary = await page.evaluate(() => window.__c6.summary);
    out.getChanges = await page.evaluate(() => { const ts = []; for (let i = 0; i < 3; i++) { const s = performance.now(); window.__c6.grid.getChanges(); ts.push(Math.round(performance.now() - s)); } return ts; });
    c = await rowsCount(page);
    await page.evaluate(() => { window.__probe.keyAt = performance.now(); window.__c6.grid.revertChanges(); });
    out.revert = await waitRowsCommit(page, c);
    await cell(page, 1000001, 'cost').click();
    c = await rowsCount(page);
    await page.keyboard.press(`${mod}+z`);
    out.undo = await waitRowsCommit(page, c);
    await page.waitForTimeout(500);
    out.markSaved = await page.evaluate(() => { const ch = window.__c6.grid.getChanges(); const s = performance.now(); window.__c6.grid.markChangesSaved(ch); return { ms: Math.round(performance.now() - s), cells: ch.cellCount }; });
    await page.waitForTimeout(300);
    out.summaryAfterSaved = await page.evaluate(() => window.__c6.summary);
  }
  out.logs = logs;
  console.log(JSON.stringify(out));
  await browser.close();
})();
