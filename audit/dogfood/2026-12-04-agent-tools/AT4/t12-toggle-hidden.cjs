const { open, save } = require('./lib.cjs');
const out = [];
function rec(step, data) { out.push({ step, ...data }); console.log('##', step, JSON.stringify(data).slice(0, 1500)); }
(async () => {
  const { browser, page, logs } = await open({ query: '?keep=1' });
  const ex = (name, input) => page.evaluate(({ name, input }) => window.__assistant.execute(name, input), { name, input });
  const mcpNames = () => page.evaluate(async () => (await document.modelContext.getTools()).map((t) => t.name));
  const mcp = (name, input) => page.evaluate(async ({ name, input }) => {
    const mc = document.modelContext; const t = (await mc.getTools()).find((x) => x.name === name);
    if (!t) return 'missing'; try { return await mc.executeTool(t, input); } catch (e) { return 'threw ' + String(e); }
  }, { name, input });
  await page.waitForTimeout(500);
  const logsBefore = logs.length;
  rec('before', { v: await page.evaluate(() => window.__toolsVersion), names: (await mcpNames()).length });
  // 1. 設定タブで「書く前に確かめる」を外す(人のクリック)
  await page.getByRole('tab', { name: '設定' }).click();
  await page.getByText('AI が表に書く前に確かめる').click();
  await page.waitForTimeout(500);
  const names = await mcpNames();
  rec('after-toggle', { v: await page.evaluate(() => window.__toolsVersion), count: names.length, dup: names.filter((n, i) => names.indexOf(n) !== i), names, newLogs: logs.slice(logsBefore).map((l) => l.type + ': ' + l.text.slice(0, 160)) });
  // 2. 問い合わせの表はダッシュボードのタブ(今は隠れている)
  const inq = await page.evaluate(() => { const r = document.querySelector('.inquiry-box .ssg-root'); if (!r) return { mounted: false }; const cs = getComputedStyle(r); const panel = r.closest('[data-slot="tabs-panel"], [role="tabpanel"]'); return { mounted: true, visible: r.getClientRects().length > 0, panelHidden: panel?.hidden, display: cs.display }; });
  rec('inquiry-hidden-tab', inq);
  const before5005 = await page.evaluate(() => window.__app.getInquiries().find((r) => r.no === 5005).state);
  rec('hidden-tab-tools', {
    get_view: JSON.stringify(await ex('inquiries_get_view', {})).slice(0, 200),
    set_cells: await ex('inquiries_set_cells', { edits: [{ rowKey: 5005, column: 'state', value: before5005 === '完了' ? '未対応' : '完了' }] }),
    before5005,
    after5005: await page.evaluate(() => window.__app.getInquiries().find((r) => r.no === 5005).state),
    go: await ex('inquiries_go_to_row', { rowKey: 5015, index: null, column: null }),
    activeEl: await page.evaluate(() => document.activeElement?.tagName + '.' + document.activeElement?.className),
  });
  // UI SDK の snapshot ではダッシュボードは?
  const snap = await ex('snapshot', {});
  rec('snapshot', { comps: snap.map((c) => ({ c: c.component, l: c.label, closed: c.closed, v: c.value })) });
  // 3. 顧客の一覧(keepMounted)を開いて閉じる(人)→ 閉じたまま書く
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('[data-slot="dialog-content"][data-open] .ssg-root [data-pane="center"].ssg-body-row');
  await page.locator('[data-slot="dialog-content"]').getByRole('button', { name: '閉じる' }).click();
  await page.waitForTimeout(500);
  const hiddenInfo = await page.evaluate(() => { const r = document.querySelector('.grid-box .ssg-root'); return { mounted: !!r, visible: r ? r.getClientRects().length > 0 : null, w: r?.getBoundingClientRect().width }; });
  rec('closed-keep', hiddenInfo);
  const w = await ex('customers_set_cells', { edits: [{ rowKey: 'C-0123', column: 'status', value: '休眠' }, { rowKey: 'C-0124', column: 'sales', value: -5 }] });
  const go = await ex('customers_go_to_row', { rowKey: 'C-0500', index: null, column: 'status' });
  const gv = await ex('customers_get_view', {});
  rec('closed-keep-tools', { w, go, gvOk: gv.ok, activeCell: gv.activeCell, rowCounts: gv.rowCounts, c123: await page.evaluate(() => window.__app.getCustomers().find((r) => r.id === 'C-0123').status), activeEl: await page.evaluate(() => document.activeElement?.tagName + '.' + document.activeElement?.className) });
  // 4. 開き直す
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForTimeout(600);
  rec('reopen-keep', {
    changes: await page.evaluate(() => { const c = window.__app.customerGrid.current.getChanges(); return { rowCount: c.rowCount, keys: c.rows.map((r) => r.rowKey) }; }),
    marks: await page.evaluate(() => document.querySelectorAll('.ssg-row-header-cell--unsaved').length),
    active: await page.evaluate(() => window.__app.customerGrid.current.getActiveCell()),
    scrollTop: await page.evaluate(() => { const b = document.querySelector('.grid-box [data-ssg-scroll], .grid-box .ssg-body-scroll, .grid-box .ssg-scroll'); return b ? b.scrollTop : null; }),
  });
  await page.screenshot({ path: __dirname + '/shots/12-reopen-keep.png' });
  // Ctrl+Z
  await page.locator('[data-slot="dialog-content"] [data-pane="center"].ssg-body-row').first().locator('[role="gridcell"]').nth(1).click();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  rec('undo-keep', { c123: await page.evaluate(() => window.__app.getCustomers().find((r) => r.id === 'C-0123').status), changes: await page.evaluate(() => window.__app.customerGrid.current.getChanges().rowCount) });
  out.logs = logs.filter((l) => l.type !== 'debug' && l.type !== 'info').map((l) => l.type + ': ' + l.text.slice(0, 300));
  save('t12-toggle-hidden.json', out);
  await browser.close();
})();
