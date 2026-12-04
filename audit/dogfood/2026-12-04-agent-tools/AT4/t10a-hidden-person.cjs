const { open, save } = require('./lib.cjs');
const out = {};
(async () => {
  const { browser, page, logs } = await open();
  const ex = (name, input) => page.evaluate(({ name, input }) => window.__assistant.execute(name, input), { name, input });
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('.ssg-root [data-pane="center"].ssg-body-row');
  // 人が与信メモ(AI に隠した列)で絞り込み・並べ替え
  await page.evaluate(() => {
    const g = window.__app.customerGrid.current;
    g.applyState({ filters: { columnFilters: { creditNote: { kind: 'text', value: '遅延' } } }, sort: [{ columnKey: 'creditNote', direction: 'desc' }] });
  });
  await page.waitForTimeout(300);
  out.stateAfterPerson = await page.evaluate(() => { const g = window.__app.customerGrid.current; const s = g.getState(); return { filters: s.filters, sort: s.sort, counts: g.getRowCounts() }; });
  const v = await ex('customers_get_view', {});
  out.view = { view: v.view, rowCounts: v.rowCounts, allowed: v.allowed };
  out.viewJson = JSON.stringify(v).includes('遅延');
  // AI が refine で別の条件を足す
  out.refine = await ex('customers_set_view', { mode: 'refine', filters: [{ column: 'region', op: 'in', value: null, values: ['関東'], to: null }], sort: null, search: null, hide: [], show: [] });
  out.stateAfterRefine = await page.evaluate(() => { const g = window.__app.customerGrid.current; const s = g.getState(); return { filters: Object.keys(s.filters.columnFilters), sort: s.sort, counts: g.getRowCounts() }; });
  // AI が replace
  out.replace = await ex('customers_set_view', { mode: 'replace', filters: [{ column: 'region', op: 'in', value: null, values: ['関東'], to: null }], sort: [], search: null, hide: [], show: [] });
  out.stateAfterReplace = await page.evaluate(() => { const g = window.__app.customerGrid.current; const s = g.getState(); return { filters: s.filters, sort: s.sort, counts: g.getRowCounts() }; });
  // AI が read_rows で並べた順の行を読む(隠した列で並べた順が漏れるか: 行の並び)
  await page.evaluate(() => {
    const g = window.__app.customerGrid.current;
    g.applyState({ filters: { columnFilters: {} , globalText: ''}, sort: [{ columnKey: 'creditNote', direction: 'asc' }] });
  });
  await page.waitForTimeout(200);
  const v2 = await ex('customers_get_view', {});
  out.viewSortedByHidden = { view: v2.view };
  out.readSorted = await ex('customers_read_rows', { start: 0, count: 5, columns: ['id'] });
  await page.screenshot({ path: 'shots/10a-hidden-person.png' });
  out.logs = logs.filter((l) => l.type !== 'debug');
  save('t10a-hidden-person.json', out);
  console.log(JSON.stringify(out, null, 1).slice(0, 7000));
  await browser.close();
})();
