const { open, save } = require('./lib.cjs');
const out = [];
function rec(step, data) { out.push({ step, ...data }); console.log(step, JSON.stringify(data).slice(0, 1200)); }
(async () => {
  const { browser, page, logs } = await open();
  const lastTools = (n) => page.evaluate((n) => (window.__toolLog || []).slice(-n).map((e) => ({ name: e.name, input: e.input, output: e.output })), n);
  const doneCount = () => page.evaluate(() => window.__scriptDone ?? 0);
  async function runScript(id) {
    const before = await doneCount();
    await page.locator(`[data-script="${id}"]`).click();
    return before;
  }
  const waitDone = (before) => page.waitForFunction((b) => (window.__scriptDone ?? 0) > b, before, { timeout: 60000 });
  const cellText = (key, col) => page.evaluate(({ key, col }) => {
    const g = window.__app.customerGrid.current; const i = g.getViewRowIndex(key); if (i < 0 || i == null) return '(not shown)';
    const row = window.__app.getCustomers().find((r) => r.id === key); return row ? row[col] : null;
  }, { key, col });

  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('.ssg-root [data-pane="center"].ssg-body-row');
  const orig123 = await page.evaluate(() => window.__app.getCustomers().find((r) => r.id === 'C-0123').status);
  rec('orig', { orig123 });

  // 1. 書く(confirm で「書く」)
  let b = await runScript('status123');
  await page.waitForSelector('[data-slot="alert-dialog-content"][data-open]');
  const confirmText = await page.locator('[data-slot="alert-dialog-content"]').innerText();
  await page.screenshot({ path: __dirname + '/shots/07-confirm.png' });
  rec('confirm-shown', { confirmText, alertInDialog: await page.evaluate(() => !!document.querySelector('[data-slot="alert-dialog-content"]').closest('[data-slot="dialog-content"]')) });
  await page.locator('[data-slot="alert-dialog-content"]').getByRole('button', { name: '書く' }).click();
  await waitDone(b);
  await page.waitForTimeout(300);
  rec('after-write', { tools: await lastTools(2), value: await cellText('C-0123', 'status'), changes: await page.evaluate(() => { const c = window.__app.customerGrid.current.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.map((r) => ({ k: r.rowKey, cols: r.columnKeys, orig: r.original.status, now: r.row.status })) }; }), dialog: await page.evaluate(() => !!document.querySelector('[data-slot="dialog-content"][data-open]')) });
  const markInfo = await page.evaluate(() => {
    const g = window.__app.customerGrid.current; const vi = g.getViewRowIndex('C-0123');
    const cells = [...document.querySelectorAll('.ssg-body-cell--unsaved')].map((c) => c.closest('[role="row"]')?.getAttribute('aria-rowindex') + ':' + c.getAttribute('data-ssg-col-key'));
    return { vi, unsavedCells: cells, active: g.getActiveCell() };
  });
  rec('mark', markInfo);
  await page.screenshot({ path: __dirname + '/shots/07-after-write.png' });

  // 2. Ctrl+Z 1 回(グリッドにフォーカスを置いてから。セルを押す)
  await page.locator('[data-slot="dialog-content"] [data-pane="center"].ssg-body-row').first().locator('[role="gridcell"]').first().click();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  rec('after-undo', { value: await cellText('C-0123', 'status'), changes: await page.evaluate(() => window.__app.customerGrid.current.getChanges().rowCount) });

  // 3. confirm で「やめる」
  b = await runScript('status123');
  await page.waitForSelector('[data-slot="alert-dialog-content"][data-open]');
  await page.locator('[data-slot="alert-dialog-content"]').getByRole('button', { name: 'やめる' }).click();
  await waitDone(b);
  rec('refused', { tools: await lastTools(1), value: await cellText('C-0123', 'status'), chat: await page.evaluate(() => [...document.querySelectorAll('.chat li')].slice(-1).map((l) => l.textContent)), dialog: await page.evaluate(() => !!document.querySelector('[data-slot="dialog-content"][data-open]')) });

  // 4. 与信メモ(社外秘)
  b = await runScript('credit');
  await waitDone(b);
  rec('credit', { tools: await lastTools(1) });
  const creditWrite = await page.evaluate(() => window.__assistant.execute('customers_set_cells', { edits: [{ rowKey: 'C-0001', column: 'creditNote', value: 'AI が書いた' }] }));
  rec('credit-write', { creditWrite });
  const creditSort = await page.evaluate(() => window.__assistant.execute('customers_set_view', { mode: 'replace', filters: [{ column: 'creditNote', op: 'contains', value: '遅延', values: null, to: null }], sort: [{ column: 'creditNote', direction: 'asc' }], search: '支払い遅延', hide: [], show: [] }));
  rec('credit-view', { creditSort, counts: await page.evaluate(() => window.__app.customerGrid.current.getRowCounts()) });
  await page.evaluate(() => window.__assistant.execute('customers_set_view', { mode: 'replace', filters: [], sort: [], search: null, hide: [], show: [] }));

  // 5. 休眠をすべて見込みに(大量の書き込み)
  b = await runScript('dormantToProspect');
  await page.waitForSelector('[data-slot="alert-dialog-content"][data-open]', { timeout: 60000 });
  const bigConfirm = await page.locator('[data-slot="alert-dialog-content"]').innerText();
  await page.locator('[data-slot="alert-dialog-content"]').getByRole('button', { name: '書く' }).click();
  await waitDone(b);
  await page.waitForTimeout(300);
  const tl = await lastTools(12);
  rec('bulk', { bigConfirm, calls: tl.map((t) => t.name + ' ' + JSON.stringify(t.input).slice(0, 100) + ' => ' + JSON.stringify(t.output).slice(0, 300)), chat: await page.evaluate(() => [...document.querySelectorAll('.chat li')].slice(-1).map((l) => l.textContent)), changes: await page.evaluate(() => { const c = window.__app.customerGrid.current.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount }; }), counts: await page.evaluate(() => window.__app.customerGrid.current.getRowCounts()), dormantLeft: await page.evaluate(() => window.__app.getCustomers().filter((r) => r.status === '休眠').length) });
  await page.screenshot({ path: __dirname + '/shots/07-bulk.png' });
  await page.locator('[data-slot="dialog-content"] [data-pane="center"].ssg-body-row').first().locator('[role="gridcell"]').first().click().catch(() => {});
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  rec('bulk-undo', { dormant: await page.evaluate(() => window.__app.getCustomers().filter((r) => r.status === '休眠').length), changes: await page.evaluate(() => window.__app.customerGrid.current.getChanges().rowCount) });

  // 6. 書いて保存
  await page.evaluate(() => window.__assistant.execute('customers_set_view', { mode: 'replace', filters: [], sort: [], search: null, hide: [], show: [] }));
  b = await runScript('status123');
  await page.waitForSelector('[data-slot="alert-dialog-content"][data-open]');
  await page.locator('[data-slot="alert-dialog-content"]').getByRole('button', { name: '書く' }).click();
  await waitDone(b);
  await page.getByRole('button', { name: '変更を保存' }).click();
  await page.waitForTimeout(600);
  rec('saved', { saved: await page.evaluate(() => window.__app.saved), msg: await page.locator('.save-message').innerText(), changesAfter: await page.evaluate(() => window.__app.customerGrid.current.getChanges().rowCount) });

  save('t07-write.json', { out, logs: logs.filter((l) => !['debug', 'info'].includes(l.type)).map((l) => l.text.slice(0, 400)) });
  console.log(JSON.stringify(logs.filter((l) => !['debug', 'info'].includes(l.type)).map((l) => l.text.slice(0, 160)), null, 1));
  await browser.close();
})();
