const { open, save } = require('./lib.cjs');
const out = [];
function rec(step, data) { out.push({ step, ...data }); console.log('##', step, JSON.stringify(data).slice(0, 900)); }
(async () => {
  const { browser, page, logs } = await open();
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('.ssg-root [data-pane="center"].ssg-body-row');
  await page.evaluate(() => window.__assistant.execute('customers_set_view', { mode: 'replace', filters: [{ column: 'region', op: 'in', value: null, values: ['九州'], to: null }], sort: null, search: null, hide: [], show: [] }));
  const cases = {
    readOnly: [{ rowKey: 'C-0002', column: 'id', value: 'X' }],
    invalid: [{ rowKey: 'C-0002', column: 'sales', value: -5 }],
    notShown: [{ rowKey: 'C-0001', column: 'status', value: '休眠' }],
    notFound: [{ rowKey: 'C-9999', column: 'status', value: '休眠' }],
    badOption: [{ rowKey: 'C-0002', column: 'status', value: '解約' }],
    same: [{ rowKey: 'C-0002', column: 'status', value: '休眠' }],
    mixed: [{ rowKey: 'C-0002', column: 'region', value: '関東' }, { rowKey: 'C-0001', column: 'status', value: '休眠' }, { rowKey: 'C-0002', column: 'id', value: 'Y' }],
  };
  for (const [name, edits] of Object.entries(cases)) {
    const p = page.evaluate((edits) => window.__assistant.execute('customers_set_cells', { edits }), edits);
    let shown = false, text = null;
    try { await page.waitForSelector('[data-slot="alert-dialog-content"][data-open]', { timeout: 1500 }); shown = true; text = await page.locator('[data-slot="alert-dialog-content"] [data-slot="alert-dialog-description"]').innerText().catch(() => page.locator('[data-slot="alert-dialog-content"]').innerText()); } catch {}
    if (shown) { await page.locator('[data-slot="alert-dialog-content"]').getByRole('button', { name: '書く' }).click(); }
    const r = await p;
    rec(name, { confirmShown: shown, text, r });
    await page.waitForTimeout(200);
    // 九州に戻す(mixed で region を変えた行)
  }
  // Ctrl+Z の回数(書けなかった呼び出しで履歴が積まれたか)
  out.logs = logs.filter((l) => !['debug', 'info'].includes(l.type)).map((l) => l.text.slice(0, 200));
  save('t13-confirm-skip.json', out);
  await browser.close();
})();
