// ツリー・行グループ・ラベル行 + ページ送り
const P = require('./pglib.cjs');

async function tree() {
  const { browser, page, msgs } = await P.open(5686, 'tree');
  await page.waitForTimeout(800);
  const H = (fn, a) => page.evaluate(fn, a);
  const res = {};
  const lg = async () => (await P.takeLog(page)).map((l) => l.name + (l.name === 'onPageChange' ? `(${l.data.page}/${l.data.pageCount})` : l.name === 'onTreeRowOpenChange' ? JSON.stringify(l.data) : ''));
  res.initial = { info: await H(() => window.__h.tree.getPageInfo()), counts: await H(() => window.__h.tree.getRowCounts()), rows: await P.visibleRows(page, 3), log: await lg() };
  await page.getByRole('button', { name: 'すべて開く' }).click();
  await page.waitForTimeout(400);
  res.expandAll = { info: await H(() => window.__h.tree.getPageInfo()), log: await lg() };
  await H(() => window.__h.tree.setPage(3));
  await page.waitForTimeout(300);
  res.p4 = { info: await H(() => window.__h.tree.getPageInfo()), rows: await P.visibleRows(page, 3) };
  await page.screenshot({ path: '../shots/pg-tree-p4.png' });
  // 4 ページ目の最初の親を閉じる(ページの中の子が減る)
  const toggles = await page.locator('[data-pane="center"] .ssg-tree-toggle, .ssg-tree-toggle').count();
  await page.locator('.ssg-tree-toggle').first().click();
  await page.waitForTimeout(400);
  res.closeOnP4 = { info: await H(() => window.__h.tree.getPageInfo()), rows: await P.visibleRows(page, 3), log: await lg(), toggles };
  // 4 ページ目で編集
  const vr = await P.visibleRows(page, 6);
  const leaf = vr.find((r) => /課/.test(r[3]));
  await P.clickCell(page, Number(leaf[0]), 'budget');
  await page.keyboard.type('777');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  res.edit = { leaf, changes: await P.changes(page, 'tree'), info: await H(() => window.__h.tree.getPageInfo()) };
  // 1 ページ目へ替えて元に戻す
  await H(() => window.__h.tree.setPage(0));
  await page.waitForTimeout(300);
  await P.clickCell(page, 0, 'name');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  res.undo = { info: await H(() => window.__h.tree.getPageInfo()), changes: (await P.changes(page, 'tree')).cellCount, active: await H(() => window.__h.tree.getActiveCell()) };
  // すべて閉じる(最後のページにいた)
  await H(() => window.__h.tree.setPage(6));
  await page.waitForTimeout(200);
  await lg();
  await page.getByRole('button', { name: 'すべて閉じる' }).click();
  await page.waitForTimeout(400);
  res.collapseAllFromLast = { info: await H(() => window.__h.tree.getPageInfo()), log: await lg() };
  // revealRow で深い子へ
  await H(() => window.__h.tree.revealRow('d140'));
  await page.waitForTimeout(400);
  res.reveal = { info: await H(() => window.__h.tree.getPageInfo()), active: await H(() => window.__h.tree.getActiveCell()), idx: await H(() => window.__h.tree.getViewRowIndex('d140')), log: await lg() };
  res.state = await H(() => { const s = window.__h.tree.getState(); return { page: s.page, pageSize: s.pageSize, closed: s.closedTreeRows?.length }; });
  await page.screenshot({ path: '../shots/pg-tree-reveal.png' });
  res.msgs = msgs;
  await browser.close();
  return res;
}

async function group() {
  const { browser, page, msgs } = await P.open(5686, 'group');
  await page.waitForTimeout(800);
  const H = (fn, a) => page.evaluate(fn, a);
  const res = {};
  const lg = async () => (await P.takeLog(page)).filter((l) => l.name !== 'onStateChange').map((l) => l.name + (l.name === 'onPageChange' ? `(${l.data.page}/${l.data.pageCount})` : ''));
  res.initial = { info: await H(() => window.__h.group.getPageInfo()), rows: await P.visibleRows(page, 2) };
  await H(() => window.__h.group.setPage(5));
  await page.waitForTimeout(300);
  res.p6 = { info: await H(() => window.__h.group.getPageInfo()), rows: await P.visibleRows(page, 3) };
  await page.screenshot({ path: '../shots/pg-group-p6.png' });
  await lg();
  // 6 ページ目の最初のグループ行を閉じる
  await page.locator('.ssg-group-cell button').first().click();
  await page.waitForTimeout(400);
  res.collapseOne = { info: await H(() => window.__h.group.getPageInfo()), rows: await P.visibleRows(page, 3), log: await lg() };
  await page.getByRole('button', { name: 'すべて閉じる' }).click();
  await page.waitForTimeout(400);
  res.collapseAll = { info: await H(() => window.__h.group.getPageInfo()), log: await lg() };
  await page.getByRole('button', { name: 'すべて開く' }).click();
  await page.waitForTimeout(400);
  res.expandAll = { info: await H(() => window.__h.group.getPageInfo()), log: await lg() };
  // 合計行は全体
  res.total = await H(() => document.querySelector('.ssg-total-row')?.closest('.ssg-root')?.querySelectorAll('.ssg-total-cell') ? [...document.querySelectorAll('.ssg-total-cell')].map((c) => c.textContent).filter(Boolean) : null);
  res.msgs = msgs;
  await browser.close();
  return res;
}

async function label() {
  const { browser, page, msgs } = await P.open(5686, 'label');
  await page.waitForTimeout(800);
  const H = (fn, a) => page.evaluate(fn, a);
  const res = {};
  res.initial = { info: await H(() => window.__h.label.getPageInfo()), counts: await H(() => window.__h.label.getRowCounts()) };
  const pages = [];
  for (let p = 0; p < res.initial.info.pageCount; p++) {
    await H((p) => window.__h.label.setPage(p), p);
    await page.waitForTimeout(250);
    const rows = await P.visibleRows(page, 2);
    const stickyLabel = await H(() => [...document.querySelectorAll('[class*="label-row"]')].filter((e) => e.getBoundingClientRect().height > 0).slice(0, 2).map((e) => e.className + '|' + e.textContent.slice(0, 10) + '|' + Math.round(e.getBoundingClientRect().top)));
    pages.push({ p, rows, stickyLabel });
    if (p === 1) await page.screenshot({ path: '../shots/pg-label-p2.png' });
  }
  res.pages = pages;
  // ページ 2 でフィルハンドルを下へ(ラベル行をまたぐか)
  res.msgs = msgs;
  await browser.close();
  return res;
}

(async () => {
  const which = process.argv[2];
  const out = {};
  if (!which || which === 'tree') out.tree = await tree();
  if (!which || which === 'group') out.group = await group();
  if (!which || which === 'label') out.label = await label();
  console.log(JSON.stringify(out, null, 1));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
