// 5,000 行 × 200 列の出荷計画の速さ。引数: track
const L = require('./lib.cjs');
const { launch, checkMarks, cell, mod, visibleRowKeys, installProbe, waitRowsCommit, rowsCount, scrollFrames, heap, median } = L;
const track = process.argv[2] ?? '1', extra = process.argv[3] ?? '';
(async () => {
  const t0 = Date.now();
  const { browser, page, logs } = await launch(`http://localhost:5626/?table=plan&track=${track}${extra}`);
  const out = { track, loadMs: Date.now() - t0 };
  await installProbe(page);
  await page.waitForTimeout(1500);
  out.heapStart = await heap(page);
  const grid = await page.locator('[role="grid"]').boundingBox();
  const gx = grid.x + 800, gy = grid.y + 400;
  out.scrollV = await scrollFrames(page, { dy: 100, durationMs: 2500, x: gx, y: gy });
  out.scrollH = await scrollFrames(page, { dx: 200, dy: 0, durationMs: 2500, x: gx, y: gy });
  await page.evaluate(() => window.__c6.grid.setScrollPosition({ top: 0, left: 0 }));
  await page.waitForTimeout(400);
  // 1 セルの編集(5 回)
  const ed = [];
  for (let i = 0; i < 5; i++) {
    await cell(page, `P-0000${2 + i}`, 'd003').click();
    await page.keyboard.type(String(50 + i));
    const c = await rowsCount(page);
    await page.keyboard.press('Enter');
    ed.push((await waitRowsCommit(page, c)).toPaint);
    await page.waitForTimeout(200);
  }
  out.edit1 = ed;
  // 計画の 1 行目(141〜160 日目)を貼る → 範囲を選んでフィルハンドルをダブルクリック
  await page.evaluate(() => navigator.clipboard.writeText(Array.from({ length: 20 }, (_, i) => 40 + i).join('\t')));
  await cell(page, 'P-00001', 'd003').click();
  await page.keyboard.press(`${mod}+ArrowRight`);
  for (let i = 0; i < 55; i++) await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(300);
  out.activeBeforePaste = await page.evaluate(() => { const a = window.__c6.grid.getActiveCell(); return a; });
  let c = await rowsCount(page);
  await page.keyboard.press(`${mod}+v`);
  await waitRowsCommit(page, c);
  await page.waitForTimeout(300);

  await page.waitForTimeout(300);
  const fh = page.locator('.ssg-fill-handle');
  // フィルハンドルが見えるまで横へホイール
  for (let i = 0; i < 30; i++) { const bb = await fh.boundingBox(); if (bb && bb.x < 1300) break; await page.mouse.move(800, 400); await page.mouse.wheel(150, 0); await page.waitForTimeout(80); }
  await page.waitForTimeout(300);
  out.fillHandleVisible = await fh.isVisible();
  const b = await fh.boundingBox();
  c = await rowsCount(page);
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
  out.fillDbl = await waitRowsCommit(page, c, 'pointerAt');
  await page.waitForTimeout(800);
  if (track === '1') {
    out.summaryAfterFill = await page.evaluate(() => window.__c6.summary);
    out.getChangesFill = await page.evaluate(() => { const ts = []; for (let i = 0; i < 5; i++) { const s = performance.now(); window.__c6.grid.getChanges(); ts.push(performance.now() - s); } ts.sort((a, b) => a - b); return +ts[2].toFixed(1); });
    out.marksAfterFill = await checkMarks(page);
  }
  out.cellAfterFill = await page.evaluate(() => { const rows = window.__c6.grid; return null; });
  await page.screenshot({ path: `shots/plan-${track}-fill.png` });
  out.heapAfterFill = await heap(page);
  out.scrollHMarked = await scrollFrames(page, { dx: -200, dy: 0, durationMs: 2000, x: gx, y: gy });
  out.scrollVMarked = await scrollFrames(page, { dy: 150, durationMs: 2500, x: gx, y: gy });
  if (track === '1') out.marksAfterScroll = await checkMarks(page);
  // 埋めた後の 1 セルの編集
  const keys = await visibleRowKeys(page);
  const visCols = await page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-row[data-pane="center"] .ssg-body-cell')].filter((e) => { const r = e.getBoundingClientRect(); return r.left > 400 && r.right < 1300; }).map((e) => e.getAttribute('data-ssg-col-key')))]);
  const ed2 = [];
  for (let i = 0; i < 5; i++) {
    await cell(page, keys[3 + i], visCols[2]).click();
    await page.keyboard.type(String(10 + i));
    const c2 = await rowsCount(page);
    await page.keyboard.press('Enter');
    ed2.push((await waitRowsCommit(page, c2)).toPaint);
    await page.waitForTimeout(200);
  }
  out.edit1AfterFill = ed2;
  if (track === '1') {
    c = await rowsCount(page);
    await page.evaluate(() => { window.__probe.keyAt = performance.now(); window.__c6.grid.revertChanges(); });
    out.revertAll = await waitRowsCommit(page, c);
    out.summaryAfterRevert = await page.evaluate(() => window.__c6.summary);
    // Ctrl+Z で取り消す前に戻す
    await cell(page, keys[3], visCols[2]).click();
    c = await rowsCount(page);
    await page.keyboard.press(`${mod}+z`);
    out.undoRevert = await waitRowsCommit(page, c);
    await page.waitForTimeout(500);
    out.summaryAfterUndo = await page.evaluate(() => window.__c6.summary);
    // 保存ボタン(成功させる)
    await page.evaluate(() => { window.__c6.server.failRate = 0; window.__c6.lastSave = undefined; });
    const clickAt = Date.now();
    await page.getByTestId('save').click();
    await page.waitForFunction(() => window.__c6.lastSave, null, { timeout: 60000 });
    out.saveFlow = await page.evaluate(() => window.__c6.lastSave);
    out.saveWall = Date.now() - clickAt;
    out.summaryAfterSave = await page.evaluate(() => window.__c6.summary);
  }
  out.logs = logs.slice(0, 20);
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})().catch((e) => { console.error('FAILED', e); process.exit(1); });
