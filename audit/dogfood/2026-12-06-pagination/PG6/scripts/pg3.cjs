// 受注: 検索と置換・並べ替え / 絞り込みで 1 ページ目・入力行・状態・エクスポート・表示件数・読み込み中
const P = require('./pglib.cjs');

(async () => {
  const bar = process.argv[2] || 'default';
  const { browser, page, msgs } = await P.open(5686, 'orders', { query: `delay=300&bar=${bar}&saveDelay=300` });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
  await page.waitForTimeout(400);
  const res = {};
  const H = (fn, arg) => page.evaluate(fn, arg);
  const log = async () => (await P.takeLog(page)).filter((l) => !['canEditCell'].includes(l.name));
  const names = (l) => l.map((x) => x.name + (x.name === 'onPageChange' ? `(${x.data.page})` : ''));

  // canEditCell の rowIndex(3 ページ目)
  await H(() => window.__h.orders.setPage(2));
  await page.waitForTimeout(300);
  res.canEditOnP3 = [...new Set((await P.takeLog(page)).filter((l) => l.name === 'canEditCell').map((l) => `${l.data.rowIndex}:${l.data.key}`))];

  // 1. 検索(すべてのページ)
  await P.clickCell(page, 0, 'customer');
  await page.keyboard.press('Control+f');
  await page.waitForTimeout(200);
  await page.keyboard.type('大和運輸');
  await page.waitForTimeout(800);
  const seq = [];
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(250);
    seq.push([(await P.pageInfo(page)).page, (await H(() => window.__h.orders.getActiveCell()))?.row]);
  }
  res.findSeq = seq;
  res.findLog = names(await log());
  await page.keyboard.press('Shift+Enter');
  await page.waitForTimeout(250);
  res.findBack = [(await P.pageInfo(page)).page, (await H(() => window.__h.orders.getActiveCell()))?.row];
  await page.keyboard.press('Escape');

  // 2. 置換(1 つ)→ 別のページの当たり
  await H(() => window.__h.orders.openFind({ query: '北斗物産', replace: true }));
  await page.waitForTimeout(800);
  await H(() => window.__h.orders.findNext());
  await H(() => window.__h.orders.findNext());
  await H(() => window.__h.orders.findNext());
  await page.waitForTimeout(300);
  const before = { info: await P.pageInfo(page), active: await H(() => window.__h.orders.getActiveCell()) };
  const r1 = await H(() => window.__h.orders.replaceNext('北斗物産株式会社'));
  await page.waitForTimeout(300);
  res.replaceNext = { before, r1, after: { info: await P.pageInfo(page), active: await H(() => window.__h.orders.getActiveCell()) }, changes: await P.changes(page) };
  const r2 = await H(() => window.__h.orders.replaceAll('北斗物産株式会社'));
  await page.waitForTimeout(500);
  res.replaceAll = { r2, info: await P.pageInfo(page), changes: (await P.changes(page)).rowCount };
  await H(() => window.__h.orders.closeFind());
  // 置換の後の元に戻す
  await H(() => window.__h.orders.setPage(10));
  await page.waitForTimeout(200);
  await P.clickCell(page, 0, 'customer');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  res.undoReplaceAll = { info: await P.pageInfo(page), changes: (await P.changes(page)).rowCount, active: await H(() => window.__h.orders.getActiveCell()) };
  await log();

  // 3. 並べ替えで 1 ページ目へ
  await H(() => window.__h.orders.setPage(5));
  await page.waitForTimeout(200);
  await log();
  const hdr = page.getByRole('columnheader', { name: /^数量/ }).first();
  const hb = await hdr.boundingBox();
  await page.keyboard.down('Shift');
  await page.mouse.click(hb.x + 20, hb.y + hb.height / 2);
  await page.keyboard.up('Shift');
  await page.waitForTimeout(400);
  res.sortResets = { info: await P.pageInfo(page), log: names(await log()) };

  // 4. 全体の絞り込み(ページ 3 から)
  await H(() => window.__h.orders.setPage(2));
  await page.waitForTimeout(200);
  await log();
  await page.getByPlaceholder('グローバルフィルター').click();
  await page.keyboard.type('ひかり');
  await page.waitForTimeout(1000);
  res.filterResets = { info: await P.pageInfo(page), log: names(await log()), counts: await H(() => window.__h.orders.getRowCounts()) };
  // 絞り込みの中で最後のページへ → 絞り込みを外す
  const last = (await P.pageInfo(page)).pageCount - 1;
  await H((p) => window.__h.orders.setPage(p), last);
  await page.waitForTimeout(200);
  await page.getByPlaceholder('グローバルフィルター').fill('');
  await page.waitForTimeout(1000);
  res.filterCleared = { info: await P.pageInfo(page), log: names(await log()) };

  // 5. 状態
  await H(() => window.__h.orders.applyState({ sort: [], page: 7 }));
  await page.waitForTimeout(300);
  res.applyStatePage = { info: await P.pageInfo(page), state: await H(() => { const s = window.__h.orders.getState(); return { page: s.page, pageSize: s.pageSize, sort: s.sort }; }) };
  await H(() => window.__h.orders.applyState({ pageSize: 20 }));
  await page.waitForTimeout(300);
  res.applyStatePageSize = { info: await P.pageInfo(page) };
  await H(() => window.__h.orders.applyState({ page: 999 }));
  await page.waitForTimeout(300);
  res.applyStatePage999 = { info: await P.pageInfo(page) };
  await log();

  // 6. 表示件数の選ぶ欄
  await H(() => window.__h.orders.applyState({ page: 10, pageSize: 20 })); // 先頭は行 200
  await page.waitForTimeout(300);
  await page.locator('.ssg-pager select').selectOption('100');
  await page.waitForTimeout(300);
  res.selectPageSize = { info: await P.pageInfo(page), log: names(await log()) };

  // 7. エクスポート
  res.csvPage = await H(() => { const c = window.__h.orders.exportCsv({ scope: 'page' }).trim().split('\n'); return [c.length, c[1]?.slice(0, 20), c[c.length - 1]?.slice(0, 20)]; });
  res.csvView = await H(() => window.__h.orders.exportCsv({ scope: 'view' }).trim().split('\n').length);
  res.exportDataPage = await H(() => { const d = window.__h.orders.getExportData({ scope: 'page' }); return { rows: d.rows.length }; });

  // 8. 開き直す(initialState)
  await page.reload();
  await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
  await page.waitForTimeout(500);
  res.reload = { info: await P.pageInfo(page), rows: await P.visibleRows(page, 2) };
  res.reloadSaved = await H(() => { const s = JSON.parse(localStorage.getItem('pg6-orders-state')); return { page: s.page, pageSize: s.pageSize }; });
  res.reloadLog = names(await log());

  // 9. 読み込み直し(5 ページ目の途中で)
  await H(() => window.__h.orders.setPage(4));
  await page.waitForTimeout(200);
  await P.clickCell(page, 3, 'memo');
  await log();
  await page.getByRole('button', { name: '再読み込み' }).click();
  await page.waitForTimeout(100);
  // 読み込み中に打つ・貼る・Delete
  await page.keyboard.press('Delete');
  await page.keyboard.type('x');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  res.duringLoading = { cls: await page.evaluate(() => document.querySelector('.ssg-root').className), editor: await page.locator('.ssg-cell-editor').count(), changes: (await P.changes(page)).rowCount };
  await page.keyboard.press('Escape');
  // 読み込み中にページを替える
  await P.clickPager(page, '次のページ');
  res.pageDuringLoading = await P.pageInfo(page);
  await page.waitForFunction(() => window.__log.filter((l) => l.name === 'loaded').length >= 1);
  await page.waitForTimeout(400);
  res.afterReload = { info: await P.pageInfo(page), log: names(await log()) };

  console.log(JSON.stringify(res, null, 1));
  console.log(msgs);
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
