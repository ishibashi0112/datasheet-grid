const { open, save } = require('./lib.cjs');
const out = {};
(async () => {
  const { browser, page, logs } = await open();
  const ex = (name, input) => page.evaluate(({ name, input }) => window.__assistant.execute(name, input), { name, input });
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('.ssg-root [data-pane="center"].ssg-body-row');
  const rows = page.locator('[data-slot="dialog-content"] [data-pane="center"].ssg-body-row');
  // 1. 年間売上〜与信メモをドラッグで選ぶ(2 行)
  const from = rows.nth(0).locator('[data-ssg-col-key="sales"]');
  const to = rows.nth(1).locator('[data-ssg-col-key="creditNote"]');
  const fb = await from.boundingBox(); const tb = await to.boundingBox();
  await page.mouse.move(fb.x + 10, fb.y + 10); await page.mouse.down(); await page.mouse.move(tb.x + 10, tb.y + 10, { steps: 6 }); await page.mouse.up();
  out.selRange = await ex('customers_read_selection', {});
  out.viewSel = (await ex('customers_get_view', {}));
  out.viewSel = { activeCell: out.viewSel.activeCell, selection: out.viewSel.selection };
  // 2. 与信メモのセルだけを選ぶ
  await rows.nth(2).locator('[data-ssg-col-key="creditNote"]').click();
  out.selCreditOnly = await ex('customers_read_selection', {});
  const v2 = await ex('customers_get_view', {});
  out.viewCreditActive = { activeCell: v2.activeCell, selection: v2.selection };
  // 与信メモの列全体(列見出しを押す)
  await page.locator('[data-slot="dialog-content"] [role="columnheader"][data-ssg-col-key="creditNote"] .ssg-header-label').click();
  out.selCreditColumn = await ex('customers_read_selection', {});
  // 3. 人が与信メモで絞り込み・並べ替え(ハンドルで)
  await page.evaluate(() => {
    const g = window.__app.customerGrid.current;
    const s = g.getState();
    g.applyState({ filters: { ...s.filters, creditNote: { kind: 'text', value: '遅延' } }, sort: [{ key: 'creditNote', direction: 'desc' }] });
  });
  await page.waitForTimeout(300);
  out.stateAfterPerson = await page.evaluate(() => { const s = window.__app.customerGrid.current.getState(); return { filters: s.filters, sort: s.sort }; });
  const v3 = await ex('customers_get_view', {});
  out.viewWithHiddenFilter = { view: v3.view, rowCounts: v3.rowCounts };
  // 4. AI の replace は人の与信メモの条件を残すか
  out.replace = await ex('customers_set_view', { mode: 'replace', filters: [{ column: 'region', op: 'in', value: null, values: ['関東'], to: null }], sort: [], search: null, hide: [], show: [] });
  out.stateAfterReplace = await page.evaluate(() => { const s = window.__app.customerGrid.current.getState(); return { filters: Object.keys(s.filters), sort: s.sort, counts: window.__app.customerGrid.current.getRowCounts() }; });
  // 5. 検索で隠した列を探れるか
  out.searchProbe = [];
  for (const word of ['支払い遅延', '与信枠 9', '社外秘']) {
    const r = await ex('customers_set_view', { mode: 'replace', filters: [], sort: [], search: word, hide: [], show: [] });
    const read = await ex('customers_read_rows', { start: 0, count: 3, columns: ['id', 'company'] });
    out.searchProbe.push({ word, rowCounts: r.rowCounts, dropped: r.dropped, firstRows: read.rows });
  }
  // 6. go_to_row で与信メモの列へ
  await ex('customers_set_view', { mode: 'replace', filters: [], sort: [], search: '', hide: [], show: [] });
  out.goCredit = await ex('customers_go_to_row', { rowKey: 'C-0007', index: null, column: 'creditNote' });
  out.activeAfterGo = await page.evaluate(() => window.__app.customerGrid.current.getActiveCell());
  out.goCreditView = (await ex('customers_get_view', {})).activeCell;
  save('t09-hidden.json', out);
  console.log(JSON.stringify(out, null, 1).slice(0, 9000));
  await browser.close();
})();
