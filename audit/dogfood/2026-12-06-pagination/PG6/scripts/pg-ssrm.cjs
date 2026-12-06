// serverSide + ページ送り: getRows の範囲・編集の行・並べ替えで 1 ページ目
const P = require('./pglib.cjs');

(async () => {
  const { browser, page, msgs } = await P.open(5686, 'ssrm', { query: 'delay=300&saveDelay=200' });
  await page.waitForTimeout(1500);
  const H = (fn, a) => page.evaluate(fn, a);
  const res = {};
  const gr = async () => (await P.takeLog(page)).filter((l) => ['getRows', 'updateRows', 'onPageChange', 'onStateChange', 'writeError'].includes(l.name)).map((l) => l.name === 'getRows' ? `getRows[${l.data.startIndex},${l.data.endIndex}) ${JSON.stringify(l.data.query)}` : l.name === 'onPageChange' ? `onPageChange(${l.data.page})` : l.name === 'updateRows' ? `updateRows ${JSON.stringify(l.data)}` : l.name);
  res.initial = { info: await H(() => window.__h.ssrm.getPageInfo()), log: await gr(), rows: await P.visibleRows(page, 2), pager: await P.pagerButtons(page) };
  await page.screenshot({ path: '../shots/pg-ssrm-1.png' });
  // 最後のページへ
  await P.clickPager(page, 'ページ 200');
  await page.waitForTimeout(800);
  res.last = { info: await H(() => window.__h.ssrm.getPageInfo()), log: await gr(), rows: await P.visibleRows(page, 2) };
  // 37 ページ目(真ん中)へ setPage
  await H(() => window.__h.ssrm.setPage(36));
  await page.waitForTimeout(800);
  res.mid = { info: await H(() => window.__h.ssrm.getPageInfo()), log: await gr(), rows: await P.visibleRows(page, 2) };
  // ページの中で下までスクロール
  await H(() => { const sc = document.querySelector('.ssg-scroll-container'); sc.scrollTop = sc.scrollHeight; });
  await page.waitForTimeout(800);
  res.midScrolled = { log: await gr(), rows: await P.visibleRows(page, 2), scrollMax: await H(() => { const sc = document.querySelector('.ssg-scroll-container'); return [sc.scrollTop, sc.scrollHeight, sc.clientHeight]; }) };
  // 編集(見えている最初の行の在庫)
  const vr = await P.visibleRows(page, 1);
  await P.clickCell(page, Number(vr[0][0]), 'stock');
  await page.keyboard.type('123');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  res.edit = { log: await gr(), row: vr[0] };
  // 並べ替え
  await H(() => window.__h.ssrm.applyState({ sort: [{ columnKey: 'price', direction: 'desc' }] }));
  await page.waitForTimeout(900);
  res.sorted = { info: await H(() => window.__h.ssrm.getPageInfo()), log: await gr(), rows: await P.visibleRows(page, 2) };
  // 絞り込み(区分 = 文具)で件数が減る → 遠いページから
  await H(() => window.__h.ssrm.setPage(150));
  await page.waitForTimeout(800);
  await gr();
  await H(() => window.__h.ssrm.applyState({ filters: { columnFilters: { category: { kind: 'set', mode: 'include', values: ['文具'] } } } }));
  await page.waitForTimeout(1200);
  res.filtered = { info: await H(() => window.__h.ssrm.getPageInfo()), log: await gr(), counts: await H(() => window.__h.ssrm.getRowCounts()) };
  // refresh で件数が変わらないとき
  await H(() => window.__h.ssrm.setPage(5));
  await page.waitForTimeout(800);
  await gr();
  await H(() => window.__h.ssrm.refreshServerSide());
  await page.waitForTimeout(900);
  res.refresh = { info: await H(() => window.__h.ssrm.getPageInfo()), log: await gr() };
  // 表示件数を 200 に
  await page.locator('.ssg-pager select').selectOption('200');
  await page.waitForTimeout(900);
  res.size200 = { info: await H(() => window.__h.ssrm.getPageInfo()), log: await gr() };
  // エクスポート(ページ)
  res.csvPage = await H(() => window.__h.ssrm.exportCsv({ scope: 'page' }).trim().split('\n').length);
  res.csvView = await H(() => window.__h.ssrm.exportCsv({ scope: 'view' }).trim().split('\n').length);
  res.state = await H(() => { const s = window.__h.ssrm.getState(); return { page: s.page, pageSize: s.pageSize }; });
  await page.screenshot({ path: '../shots/pg-ssrm-2.png' });
  console.log(JSON.stringify(res, null, 1));
  console.log(msgs);
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
