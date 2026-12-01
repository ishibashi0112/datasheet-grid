// 100 万行 × 30 列の表の速さ(本番ビルドで)。引数: track(0/1) hl(0/1)
const L = require('./lib.cjs');
const { launch, checkMarks, cell, mod, visibleRowKeys, installProbe, waitRowsCommit, rowsCount, scrollFrames, heap, timeUntil, median } = L;
const track = process.argv[2] ?? '1';
const hl = process.argv[3] ?? '0';
const only = process.argv[4] ?? 'all';
(async () => {
  const url = `http://localhost:5626/?track=${track}&hl=${hl}`;
  const t0 = Date.now();
  const { browser, page, logs } = await launch(url);
  const out = { track, hl, loadMs: Date.now() - t0 };
  await installProbe(page);
  await page.waitForTimeout(1500);
  out.heapStart = await heap(page);
  const grid = await page.locator('[role="grid"]').boundingBox();
  const gx = grid.x + 700, gy = grid.y + 400;
  // 1. 縦の連続スクロール(何も直していない状態)
  out.scrollClean = await scrollFrames(page, { dy: 100, durationMs: 3000, x: gx, y: gy });
  // 2. Ctrl+End / Ctrl+Home
  await cell(page, (await visibleRowKeys(page))[2], 'qty').click();
  const endT = [], homeT = [];
  for (let i = 0; i < 3; i++) {
    endT.push(await timeUntil(page, () => page.keyboard.press(`${mod}+End`), `!!document.querySelector('.ssg-body-row[data-row-key="1999999"]')`));
    await page.waitForTimeout(300);
    homeT.push(await timeUntil(page, () => page.keyboard.press(`${mod}+Home`), `!!document.querySelector('.ssg-body-row[data-row-key="1000000"]')`));
    await page.waitForTimeout(300);
  }
  out.ctrlEnd = endT; out.ctrlHome = homeT;
  // 3. 1 セルの編集の確定(5 回)
  const editT = [];
  for (let i = 0; i < 5; i++) {
    await cell(page, 1000000 + 2 + i, 'qty').click();
    await page.keyboard.type(String(200 + i));
    const c = await rowsCount(page);
    await page.keyboard.press('Enter');
    editT.push((await waitRowsCommit(page, c)).toPaint);
    await page.waitForTimeout(200);
  }
  out.edit1 = editT;
  if (track === '1') {
    out.getChanges5 = await page.evaluate(() => { const ts = []; for (let i = 0; i < 10; i++) { const s = performance.now(); window.__c6.grid.getChanges(); ts.push(performance.now() - s); } ts.sort((a, b) => a - b); return +ts[5].toFixed(2); });
  }
  out.getInvalidCells = await page.evaluate(() => { const s = performance.now(); const n = window.__c6.grid.getInvalidCells().length; return { ms: Math.round(performance.now() - s), n }; });
  // 4. 1 万セルの貼り付け(1,000 行 × 10 列。原価〜優先度)
  const tsv10k = Array.from({ length: 1000 }, (_, i) => [100 + i, 10 + i, 1, 5, 2, 3, 7, 1.5, `L-${9000 + i}`, '高'].join('\t')).join('\n');
  await page.evaluate((t) => navigator.clipboard.writeText(t), tsv10k);
  await cell(page, 1000000, 'cost').scrollIntoViewIfNeeded();
  await cell(page, 1000000, 'cost').click();
  let c = await rowsCount(page);
  await page.keyboard.press(`${mod}+v`);
  out.paste10k = await waitRowsCommit(page, c);
  await page.waitForTimeout(500);
  if (track === '1') out.marksAfterPaste10k = await checkMarks(page);
  // 5. 縦 1 万行 × 1 列(担当者)の貼り付け
  await page.keyboard.press(`${mod}+Home`); await page.waitForTimeout(300);
  const tsvRows = (n) => Array.from({ length: n }, (_, i) => `西村 ${i % 97}号`).join('\n');
  await page.evaluate((t) => navigator.clipboard.writeText(t), tsvRows(10000));
  await cell(page, 1000000, 'staff').click();
  c = await rowsCount(page);
  await page.keyboard.press(`${mod}+v`);
  out.paste10kRows = await waitRowsCommit(page, c);
  await page.waitForTimeout(500);
  if (track === '1') {
    out.summary10kRows = await page.evaluate(() => window.__c6.summary);
    out.getChanges10k = await page.evaluate(() => { const ts = []; for (let i = 0; i < 5; i++) { const s = performance.now(); window.__c6.grid.getChanges(); ts.push(performance.now() - s); } ts.sort((a, b) => a - b); return +ts[2].toFixed(1); });
  }
  // 6. 印が見えている状態での縦スクロール
  out.scrollMarked = await scrollFrames(page, { dy: 100, durationMs: 3000, x: gx, y: gy });
  if (track === '1') out.marksAfterScroll = await checkMarks(page);
  // 7. revertChanges()(全部 = 約 1 万行)
  if (track === '1') {
    await page.keyboard.press(`${mod}+Home`); await page.waitForTimeout(300);
    c = await rowsCount(page);
    await page.evaluate(() => { window.__probe.keyAt = performance.now(); window.__probe.longTasks = []; window.__c6.grid.revertChanges(); });
    out.revert10k = await waitRowsCommit(page, c);
    out.afterRevert = await page.evaluate(() => window.__c6.summary);
    // 元に戻すで取り消す前に戻す
    c = await rowsCount(page);
    await cell(page, 1000000, 'qty').click();
    await page.keyboard.press(`${mod}+z`);
    out.undoRevert = await waitRowsCommit(page, c);
    await page.waitForTimeout(300);
    out.afterUndoRevert = await page.evaluate(() => window.__c6.summary);
  }
  // 8. 10 万行 × 1 列(担当者)の貼り付け
  await page.keyboard.press(`${mod}+Home`); await page.waitForTimeout(300);
  await page.evaluate((t) => navigator.clipboard.writeText(t), tsvRows(100000).replace(/西村/g, '東'));
  await cell(page, 1000000, 'staff').click();
  c = await rowsCount(page);
  await page.keyboard.press(`${mod}+v`);
  out.paste100kRows = await waitRowsCommit(page, c);
  await page.waitForTimeout(800);
  if (track === '1') {
    out.summary100k = await page.evaluate(() => window.__c6.summary);
    out.getChanges100k = await page.evaluate(() => { const ts = []; for (let i = 0; i < 5; i++) { const s = performance.now(); window.__c6.grid.getChanges(); ts.push(performance.now() - s); } ts.sort((a, b) => a - b); return +ts[2].toFixed(1); });
  }
  out.heapAfter100k = await heap(page);
  out.scrollMarked100k = await scrollFrames(page, { dy: 100, durationMs: 3000, x: gx, y: gy });
  // 9. 印を出したまま並べ替え(数量の列メニュー → 降順)
  await page.keyboard.press(`${mod}+Home`); await page.waitForTimeout(300);
  await cell(page, 1000001, 'qty').click();
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(400);
  out.colMenuItems = await page.locator('[role="menuitem"],[role="menuitemradio"]').allTextContents();
  const sortItem = page.locator('[role="menuitem"],[role="menuitemradio"]').filter({ hasText: '降順' }).first();
  c = await rowsCount(page);
  const sortStart = await page.evaluate(() => performance.now());
  await sortItem.click();
  out.sortMs = await page.evaluate((s) => new Promise((res) => { const chk = () => { const hdr = document.querySelector('.ssg-header-cell[data-ssg-col-key="qty"]'); if (hdr && /desc|降順/.test(hdr.outerHTML)) requestAnimationFrame(() => setTimeout(() => res(Math.round(performance.now() - window.__probe.pointerAt)), 0)); else requestAnimationFrame(chk); }; chk(); }), sortStart);
  await page.waitForTimeout(800);
  if (track === '1') out.marksAfterSort = await checkMarks(page);
  out.scrollSorted = await scrollFrames(page, { dy: 100, durationMs: 2000, x: gx, y: gy });
  if (track === '1') out.marksAfterSortScroll = await checkMarks(page);
  // 10. 全体フィルター(「東 5号」= 直した行の一部)
  await page.locator('.ssg-root input[type="search"], .ssg-root input[placeholder="グローバルフィルター"]').first().click();
  const fStart = Date.now();
  await page.keyboard.type('東 5号');
  await page.waitForFunction(() => /行 \d+ \/ 1000000/.test(document.querySelector('.ssg-bar-chip')?.textContent ?? '') && !/1000000 \/ 1000000/.test(document.querySelector('.ssg-bar-chip')?.textContent ?? ''), null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  out.filterMs = Date.now() - fStart;
  out.filterChip = await page.locator('.ssg-bar-chip').first().textContent();
  if (track === '1') out.marksAfterFilter = await checkMarks(page);
  await page.screenshot({ path: `shots/perf-${track}-${hl}-filter.png` });
  out.heapEnd = await heap(page);
  out.logs = logs.slice(0, 20);
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
