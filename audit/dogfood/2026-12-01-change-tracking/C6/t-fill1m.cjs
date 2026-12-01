// 100 万行の表で、備考の 1 セルからフィルハンドルをダブルクリック(下まで約 100 万セル)
const L = require('./lib.cjs');
const { launch, cell, installProbe, waitRowsCommit, rowsCount, heap } = L;
const track = process.argv[2] ?? '1';
(async () => {
  const { browser, page, logs } = await launch(`http://localhost:5626/?track=${track}`);
  await installProbe(page);
  await page.waitForTimeout(800);
  await cell(page, 1000000, 'note').scrollIntoViewIfNeeded();
  await cell(page, 1000000, 'note').dblclick(); await page.keyboard.type('要確認'); await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await cell(page, 1000000, 'note').click();
  await page.waitForTimeout(300);
  const fh = page.locator('.ssg-fill-handle');
  const b = await fh.boundingBox();
  const c = await rowsCount(page);
  const t0 = Date.now();
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
  const r = await waitRowsCommit(page, c, 'pointerAt', 300000).catch((e) => ({ error: e.message.slice(0, 80) }));
  const out = { track, fill: r, wall: Date.now() - t0 };
  await page.waitForTimeout(1500);
  out.summary = await page.evaluate(() => window.__c6.summary);
  out.chip = await page.locator('.ssg-bar-chip--unsaved').textContent().catch(() => null);
  if (track === '1') out.getChanges = await page.evaluate(() => { const s = performance.now(); const ch = window.__c6.grid.getChanges(); return { ms: Math.round(performance.now() - s), rows: ch.rowCount }; });
  out.heap = await heap(page);
  // その後の 1 セル編集
  await cell(page, 1000003, 'note').click(); await page.keyboard.type('x');
  const c2 = await rowsCount(page);
  await page.keyboard.press('Enter');
  out.editAfter = (await waitRowsCommit(page, c2)).toPaint;
  if (track === '1') {
    const c3 = await rowsCount(page);
    await page.evaluate(() => { window.__probe.keyAt = performance.now(); window.__c6.grid.revertChanges(); });
    out.revertAll = (await waitRowsCommit(page, c3, 'keyAt', 300000)).toPaint;
  }
  out.logs = logs;
  console.log(JSON.stringify(out));
  await browser.close();
})();
