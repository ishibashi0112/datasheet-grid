// 入力行は最後のページだけ・行にしてページがあふれる・行を消してページが無くなる
const P = require('./pglib.cjs');

(async () => {
  const { browser, page, msgs } = await P.open(5686, 'orders', { query: 'delay=300&bar=default&orders=1200' });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
  await page.waitForTimeout(400);
  const H = (fn, a) => page.evaluate(fn, a);
  const res = {};
  const newRowCount = () => H(() => document.querySelectorAll('[data-ssg-new-row]').length);
  res.newRowOnP1 = await newRowCount();
  res.focusNewRowFromP1 = await H(() => window.__h.orders.focusNewRow());
  await page.waitForTimeout(300);
  res.afterFocusNewRow = { info: await P.pageInfo(page), newRow: await newRowCount(), active: await H(() => window.__h.orders.getActiveCell()) };
  await page.screenshot({ path: '../shots/pg-newrow-last.png' });
  // 入力行に 1 行入れる(1200 行 = 24 ページちょうど → 1201 行で 25 ページ目)
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  await page.keyboard.type('新規A');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  res.afterCommit = { info: await P.pageInfo(page), newRow: await newRowCount(), active: await H(() => window.__h.orders.getActiveCell()), visible: await P.visibleRows(page, 4), changes: await P.changes(page) };
  await page.screenshot({ path: '../shots/pg-newrow-after.png' });
  res.log = (await P.takeLog(page)).filter((l) => !['canEditCell'].includes(l.name)).map((l) => l.name + (l.name === 'onPageChange' ? JSON.stringify(l.data) : ''));
  // 続けてもう 1 行(入力行は今どこ?)
  await page.keyboard.type('');
  // ページ 25 の行を消す → 24 ページへ寄る
  await P.clickCell(page, 0, 'customer');
  res.activeBeforeDelete = await H(() => window.__h.orders.getActiveCell());
  await page.getByRole('button', { name: 'この行を削除' }).click();
  await page.waitForTimeout(400);
  res.afterDelete = { info: await P.pageInfo(page), changes: await P.changes(page), visible: await P.visibleRows(page, 2), active: await H(() => window.__h.orders.getActiveCell()) };
  res.log2 = (await P.takeLog(page)).filter((l) => !['canEditCell'].includes(l.name)).map((l) => l.name + (l.name === 'onPageChange' ? JSON.stringify(l.data) : ''));
  // 保存
  console.log(JSON.stringify(res, null, 1));
  if (await page.getByRole('button', { name: /^保存/ }).isEnabled()) await page.getByRole('button', { name: /^保存/ }).click();
  await page.waitForTimeout(800);
  res.save = (await P.serverLog(page)).filter((s) => s.kind === 'saveOrders').map((s) => ({ changed: s.body.changed.map((r) => r.id), added: s.body.added.map((r) => r.id + ':' + r.customer), removed: s.body.removedIds }));
  console.log(JSON.stringify(res, null, 1));
  console.log(msgs);
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
