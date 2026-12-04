// 本番ビルドの速さ: 1 セルの編集の数え直し・▼ の連打・revertChanges・コピー・エクスポート
const { open, shot, sleep } = require('./lib.cjs');
const bar = (page) => page.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.textContent);
const waitBar = (page, re) => page.waitForFunction((src) => new RegExp(src).test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), re, { polling: 'raf', timeout: 60000 });
(async () => {
  const { browser, page, logs } = await open({ query: '?initial=imported&deco=200' });
  await waitBar(page, '追加 4');
  await sleep(1500);
  // 1) 1 セルの編集 → 件数が変わるまで(5 回)
  const editTimes = [];
  for (let i = 0; i < 5; i++) {
    const key = `P00000${i + 1}`;
    const cell = page.locator(`.ssg-body-row[data-row-key="${key}"] [data-ssg-col-key="stock"]`);
    await cell.click();
    await page.keyboard.type(String(7000 + i));
    const before = await bar(page);
    const t = await page.evaluate(() => performance.now());
    await page.keyboard.press('Enter');
    await page.waitForFunction((b) => document.querySelector('.ssg-bar-chip--diff')?.textContent !== b, before, { polling: 'raf' });
    const t2 = await page.evaluate(() => performance.now());
    editTimes.push(Math.round(t2 - t));
  }
  console.log('edit->recount ms (incl. Enter dispatch)', editTimes, await bar(page));
  // 2) ▼ を 30 回(実際のクリック)
  const next = page.locator('.ssg-bar-diff-nav-btn').nth(1);
  const navTimes = [];
  for (let i = 0; i < 30; i++) {
    const before = await page.evaluate(() => JSON.stringify(window.__app.grid().getActiveCell()) + (document.querySelector('.ssg-body-row--change-target')?.getAttribute('data-row-key') ?? ''));
    const t = Date.now();
    await next.click();
    await page.waitForFunction((b) => JSON.stringify(window.__app.grid().getActiveCell()) + (document.querySelector('.ssg-body-row--change-target')?.getAttribute('data-row-key') ?? '') !== b, before, { polling: 'raf', timeout: 5000 }).catch(() => navTimes.push('timeout'));
    navTimes.push(Date.now() - t);
  }
  console.log('▼ click->moved ms', navTimes.join(','));
  // 2b) goToNextChange / goToPrevChange の同期の時間(遠く: 先頭から ▲ で末尾へ)
  const far = await page.evaluate(async () => {
    const g = window.__app.grid();
    const out = [];
    g.selectCell(0, 1);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    for (let i = 0; i < 5; i++) {
      const t = performance.now(); g.goToPrevChange(); const t1 = performance.now();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const t2 = performance.now(); g.goToNextChange(); const t3 = performance.now();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      out.push([Math.round((t1 - t) * 10) / 10, Math.round((t3 - t2) * 10) / 10, JSON.stringify(g.getActiveCell())]);
    }
    return out;
  });
  console.log('prev(wrap to end) / next(wrap to start) sync ms', JSON.stringify(far));
  // 3) revertChanges 一部(1,000 行)と全部、元に戻す
  const rv = await page.evaluate(async () => {
    const g = window.__app.grid();
    const keys = window.__app.rows().slice(0, 30000).map((r) => r.code);
    const wait = (re) => new Promise((resolve) => { const s = performance.now(); const tick = () => { if (re.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? '')) resolve(Math.round(performance.now() - s)); else requestAnimationFrame(tick); }; tick(); });
    const before = document.querySelector('.ssg-bar-chip--diff')?.textContent;
    let t = performance.now(); g.revertChanges(keys); const syncPartial = performance.now() - t;
    const partialUntilBar = await new Promise((resolve) => { const s = t; const tick = () => { if (document.querySelector('.ssg-bar-chip--diff')?.textContent !== before) resolve(Math.round(performance.now() - s)); else requestAnimationFrame(tick); }; tick(); });
    const afterPartial = document.querySelector('.ssg-bar-chip--diff')?.textContent;
    t = performance.now(); g.undo(); const syncUndo = performance.now() - t;
    const undoUntil = await wait(/変更 57/);
    t = performance.now(); g.revertChanges(); const syncAll = performance.now() - t;
    const allUntil = await wait(/追加 0 行・削除 0 行・変更 0 セル/);
    const rows = window.__app.rows(), base = window.__app.baseline();
    const same = rows.length === base.length && rows.every((r, i) => r.code === base[i].code && JSON.stringify(r) === JSON.stringify(base[i]));
    t = performance.now(); g.undo(); const syncUndoAll = performance.now() - t;
    const undoAllUntil = await wait(/追加 4/);
    return { syncPartial: Math.round(syncPartial), partialUntilBar, afterPartial, syncUndo: Math.round(syncUndo), undoUntil, syncAll: Math.round(syncAll), allUntil, sameAsBaseline: same, syncUndoAll: Math.round(syncUndoAll), undoAllUntil, final: document.querySelector('.ssg-bar-chip--diff')?.textContent };
  });
  console.log('revert', JSON.stringify(rv));
  // 4) エクスポート(view)に削除の行が混ざらないか
  const ex = await page.evaluate(() => {
    const g = window.__app.grid();
    const t = performance.now();
    const csv = g.exportCsv();
    const ms = performance.now() - t;
    const lines = csv.split('\r\n');
    const now = new Set(window.__app.rows().map((r) => r.code));
    const removedCodes = window.__app.baseline().filter((r) => !now.has(r.code)).map((r) => r.code);
    const firstCol = new Set(lines.slice(1).map((l) => l.split(',')[0]));
    return { ms: Math.round(ms), lines: lines.length, header: lines[0], removedInCsv: removedCodes.filter((c) => firstCol.has(c)).length, removedTotal: removedCodes.length };
  });
  console.log('export', JSON.stringify(ex));
  console.log(logs.filter((l) => !/DevTools/.test(l)).join('\n'));
  await browser.close();
})();
