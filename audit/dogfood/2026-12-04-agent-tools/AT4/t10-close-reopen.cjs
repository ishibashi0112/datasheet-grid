const { open, save } = require('./lib.cjs');
const out = [];
function rec(step, data) { out.push({ step, ...data }); console.log('##', step, JSON.stringify(data).slice(0, 1500)); }
(async () => {
  const { browser, page, logs } = await open();
  const ex = (name, input) => page.evaluate(({ name, input }) => window.__assistant.execute(name, input), { name, input });
  const mcp = (name, input) => page.evaluate(async ({ name, input }) => {
    const mc = document.modelContext; const tools = await mc.getTools(); const t = tools.find((x) => x.name === name);
    if (!t) return { missing: name };
    try { const r = await mc.executeTool(t, JSON.stringify(input)); return { raw: r }; } catch (e) { return { threw: String(e) }; }
  }, { name, input });
  const doneCount = () => page.evaluate(() => window.__scriptDone ?? 0);
  const waitDone = (b) => page.waitForFunction((b) => (window.__scriptDone ?? 0) > b, b, { timeout: 60000 });
  const toolNames = () => page.evaluate(async () => (await document.modelContext.getTools()).map((t) => t.name));
  const inqState = (no) => page.evaluate((no) => window.__app.getInquiries().find((r) => r.no === no).state, no);

  rec('start', { version: await page.evaluate(() => window.__toolsVersion), mcpTools: await toolNames() });

  // ---- A. ダイアログを開いている間(ページは inert)に、後ろの問い合わせの表を道具で動かす
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('.ssg-root [data-pane="center"].ssg-body-row');
  const inertInfo = await page.evaluate(() => {
    const root = document.querySelector('.inquiry-box .ssg-root');
    return { inquiryRootInert: !!root.closest('[inert]'), tabsInert: !!document.querySelector('.tabs-list')?.closest('[inert]') };
  });
  rec('inert', inertInfo);
  const before5004 = await inqState(5004);
  const w = await ex('inquiries_set_cells', { edits: [{ rowKey: 5004, column: 'state', value: before5004 === '完了' ? '対応中' : '完了' }] });
  rec('inert-set-cells', { before: before5004, result: w, after: await inqState(5004) });
  const go = await ex('inquiries_go_to_row', { rowKey: 5010, index: null, column: 'state' });
  rec('inert-go', { result: go, active: await page.evaluate(() => window.__app.inquiryGrid.current.getActiveCell()), activeEl: await page.evaluate(() => { const a = document.activeElement; return a ? (a.className || a.tagName) + ' inDialog=' + !!a.closest('[data-slot="dialog-content"]') + ' inInquiry=' + !!a.closest('.inquiry-box') : null; }) });
  const readInq = await ex('inquiries_read_rows', { start: 0, count: 3, columns: null });
  rec('inert-read', { ok: readInq.ok, n: readInq.rows?.length });
  // UI SDK の橋渡しから問い合わせの表はどう見えるか
  const snap = await ex('snapshot', {});
  rec('snapshot-while-open', { comps: snap.map((c) => ({ c: c.component, l: c.label, dis: c.disabled, open: c.open })).slice(0, 30) });
  // 人の Ctrl+Z は届くか(inert の表は押せない)
  await page.screenshot({ path: __dirname + '/shots/10-inert.png' });

  // ---- B. 顧客の表に書いておく(確かめるで「書く」)
  let b = await doneCount();
  await page.locator('[data-script="status123"]').click();
  await page.waitForSelector('[data-slot="alert-dialog-content"][data-open]');
  await page.locator('[data-slot="alert-dialog-content"]').getByRole('button', { name: '書く' }).click();
  await waitDone(b);
  await page.waitForTimeout(300);
  rec('wrote-before-close', { changes: await page.evaluate(() => window.__app.customerGrid.current.getChanges().rowCount), c123: await page.evaluate(() => window.__app.getCustomers().find((r) => r.id === 'C-0123').status) });
  // AI の条件
  await ex('customers_set_view', { mode: 'replace', filters: [{ column: 'region', op: 'in', value: null, values: ['関東'], to: null }], sort: [{ column: 'sales', direction: 'desc' }], search: null, hide: [], show: [] });

  // ---- C. AI が UI SDK でダイアログを閉じる → 表の道具
  b = await doneCount();
  await page.locator('[data-script="close"]').click();
  await waitDone(b);
  await page.waitForTimeout(300);
  const chat = await page.evaluate(() => [...document.querySelectorAll('.chat li')].slice(-3).map((l) => l.textContent));
  rec('closed', { chat, dialogOpen: await page.evaluate(() => !!document.querySelector('[data-slot="dialog-content"][data-open]')), gridInDom: await page.evaluate(() => !!document.querySelector('[data-slot="dialog-content"] .ssg-root')), handle: await page.evaluate(() => !!window.__app.customerGrid.current) });
  const closedResults = {};
  closedResults.get_view = await ex('customers_get_view', {});
  closedResults.set_view = await ex('customers_set_view', { mode: 'replace', filters: [], sort: [], search: null, hide: [], show: [] });
  closedResults.read_rows = await ex('customers_read_rows', { start: 0, count: 2, columns: null });
  closedResults.read_selection = await ex('customers_read_selection', {});
  closedResults.go_to_row = await ex('customers_go_to_row', { rowKey: 'C-0001', index: null, column: null });
  closedResults.set_cells = await ex('customers_set_cells', { edits: [{ rowKey: 'C-0001', column: 'status', value: '休眠' }] });
  closedResults.mcp_get_view = await mcp('customers_get_view', {});
  closedResults.mcp_set_cells = await mcp('customers_set_cells', { edits: [{ rowKey: 'C-0001', column: 'status', value: '休眠' }] });
  rec('closed-tools', closedResults);
  rec('closed-mcp-names', { names: await toolNames(), version: await page.evaluate(() => window.__toolsVersion) });
  const c0001 = await page.evaluate(() => window.__app.getCustomers().find((r) => r.id === 'C-0001').status);
  rec('closed-c0001', { c0001 });

  // ---- D. 開き直す(人がボタンで)→ 同じ道具で
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('.ssg-root [data-pane="center"].ssg-body-row');
  await page.waitForTimeout(200);
  const reopened = {};
  reopened.version = await page.evaluate(() => window.__toolsVersion);
  reopened.get_view = await ex('customers_get_view', {});
  reopened.get_view = { ok: reopened.get_view.ok, view: reopened.get_view.view, rowCounts: reopened.get_view.rowCounts };
  reopened.changes = await page.evaluate(() => window.__app.customerGrid.current.getChanges().rowCount);
  reopened.c123 = await page.evaluate(() => window.__app.getCustomers().find((r) => r.id === 'C-0123').status);
  reopened.unsavedMarks = await page.evaluate(() => document.querySelectorAll('.ssg-body-cell--unsaved, .ssg-row-header-cell--unsaved').length);
  reopened.set_view = await ex('customers_set_view', { mode: 'replace', filters: [{ column: 'status', op: 'in', value: null, values: ['休眠'], to: null }], sort: [], search: null, hide: [], show: [] });
  reopened.gridCounts = await page.evaluate(() => window.__app.customerGrid.current.getRowCounts());
  reopened.mcp_set_view = await mcp('customers_set_view', { mode: 'replace', filters: [{ column: 'region', op: 'in', value: null, values: ['九州'], to: null }], sort: null, search: null, hide: [], show: [] });
  reopened.gridCountsAfterMcp = await page.evaluate(() => window.__app.customerGrid.current.getRowCounts());
  rec('reopened', reopened);
  // 「変更を保存」を押すと?
  await page.locator('[data-slot="dialog-content"]').getByRole('button', { name: '変更を保存' }).click();
  await page.waitForTimeout(500);
  rec('save-after-reopen', { msg: await page.locator('.save-message').innerText(), saved: await page.evaluate(() => window.__app.saved.length) });
  // Ctrl+Z は前の書き込みを戻せるか
  await page.locator('[data-slot="dialog-content"] [data-pane="center"].ssg-body-row').first().locator('[role="gridcell"]').first().click();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  rec('undo-after-reopen', { c123: await page.evaluate(() => window.__app.getCustomers().find((r) => r.id === 'C-0123').status) });

  // ---- E. AI が UI SDK でダイアログを開く(act)→ 同じ道具
  b = await doneCount();
  await page.locator('[data-script="close"]').click();
  await waitDone(b);
  await page.waitForTimeout(200);
  const viaMcpSnap = await mcp('snapshot', {});
  let snapArr = []; try { snapArr = JSON.parse(viaMcpSnap.raw); } catch { snapArr = viaMcpSnap; }
  rec('mcp-snapshot-type', { type: typeof viaMcpSnap.raw, head: String(viaMcpSnap.raw).slice(0, 400) });
  const parsed = typeof viaMcpSnap.raw === 'string' ? JSON.parse(viaMcpSnap.raw) : viaMcpSnap.raw;
  const list = Array.isArray(parsed) ? parsed : (parsed.components ?? parsed.result ?? parsed);
  const trig = Array.isArray(list) ? list.find((c) => (c.label ?? '').includes('顧客の一覧を開く')) : null;
  rec('mcp-trigger', { trig });
  if (trig) {
    const acted = await mcp('act', { steps: [{ ref: trig.ref, action: 'press', args: [] }] });
    rec('mcp-act-open', acted);
    await page.waitForTimeout(400);
    const gv = await mcp('customers_get_view', {});
    rec('mcp-get-view-after-act', { head: String(gv.raw).slice(0, 300) });
  }
  out.logs = logs.filter((l) => l.type !== 'debug' && l.type !== 'info');
  save('t10-close-reopen.json', out);
  await browser.close();
})();
