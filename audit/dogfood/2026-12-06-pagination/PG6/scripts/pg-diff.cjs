// 差分の表示 + ページ送り: 削除の行の数え方・▲ ▼ がページをまたぐ・置換
const P = require('./pglib.cjs');

(async () => {
  const { browser, page, msgs } = await P.open(5686, 'diff');
  await page.waitForTimeout(1500);
  const H = (fn, a) => page.evaluate(fn, a);
  const res = {};
  res.initial = { info: await H(() => window.__h.diff.getPageInfo()), counts: await H(() => window.__h.diff.getRowCounts()), bottom: await H(() => document.querySelector('.ssg-bar--bottom')?.textContent) };
  const seq = [];
  for (let i = 0; i < 14; i++) {
    const ok = await H(() => window.__h.diff.goToNextChange());
    await page.waitForTimeout(200);
    const info = await H(() => window.__h.diff.getPageInfo());
    const target = await H(() => { const t = document.querySelector('.ssg-body-row--change-target'); return t ? t.getAttribute('aria-rowindex') || t.getAttribute('data-row-index') : null; });
    seq.push([ok, info.page, (await H(() => window.__h.diff.getActiveCell()))?.row, target]);
  }
  res.nextSeq = seq;
  // ▼ のボタン(下部バー)で
  const navBtns = await H(() => [...document.querySelectorAll('.ssg-bar-diff-nav-btn')].map((b) => b.getAttribute('aria-label') + ':' + b.disabled));
  res.navBtns = navBtns;
  // 最後のページの削除の行
  await H(() => window.__h.diff.setPage((window.__h.diff.getPageInfo().pageCount) - 1));
  await page.waitForTimeout(300);
  res.lastPage = { info: await H(() => window.__h.diff.getPageInfo()), rows: await P.visibleRows(page, 3) };
  // 前へ ×3 (最初から後ろへ循環)
  await H(() => window.__h.diff.setPage(0));
  await page.waitForTimeout(300);
  await P.clickCell(page, 0, 'name');
  const back = [];
  for (let i = 0; i < 3; i++) {
    await H(() => window.__h.diff.goToPrevChange());
    await page.waitForTimeout(200);
    back.push([(await H(() => window.__h.diff.getPageInfo())).page, (await H(() => window.__h.diff.getActiveCell()))?.row]);
  }
  res.prevSeq = back;
  // 2 ページ目で編集して baseline と比べる
  await H(() => window.__h.diff.setPage(1));
  await page.waitForTimeout(300);
  await P.clickCell(page, 2, 'stock');
  await page.keyboard.type('5');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  res.editP2 = { changes: await H(() => { const c = window.__h.diff.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.map((r) => r.rowKey + ':' + r.columnKeys) }; }) };
  await page.screenshot({ path: '../shots/pg-diff-p2.png' });
  res.msgs = msgs;
  console.log(JSON.stringify(res, null, 1));
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
