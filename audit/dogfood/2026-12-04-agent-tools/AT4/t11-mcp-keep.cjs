const { open, save } = require('./lib.cjs');
const out = [];
function rec(step, data) { out.push({ step, ...data }); console.log('##', step, JSON.stringify(data).slice(0, 1800)); }
const query = process.argv[2] || '';
(async () => {
  const { browser, page, logs } = await open({ query });
  const ex = (name, input) => page.evaluate(({ name, input }) => window.__assistant.execute(name, input), { name, input });
  const mcp = (name, input) => page.evaluate(async ({ name, input }) => {
    const mc = document.modelContext; const tools = await mc.getTools(); const t = tools.find((x) => x.name === name);
    if (!t) return { missing: name };
    try { const r = await mc.executeTool(t, input); return { raw: r }; } catch (e) { return { threw: String(e) }; }
  }, { name, input });
  const parse = (r) => { try { return typeof r.raw === 'string' ? JSON.parse(r.raw) : r.raw ?? r; } catch { return r; } };
  const doneCount = () => page.evaluate(() => window.__scriptDone ?? 0);
  const waitDone = (b) => page.waitForFunction((b) => (window.__scriptDone ?? 0) > b, b, { timeout: 60000 });

  // WebMCP の道具の注釈
  rec('annotations', { tools: await page.evaluate(async () => (await document.modelContext.getTools()).map((t) => ({ n: t.name, a: t.annotations, keys: Object.keys(t) }))) });
  // WebMCP: snapshot → act で一覧を開く
  const s1 = await mcp('snapshot', {});
  rec('mcp-snapshot-raw', { type: typeof s1.raw, head: JSON.stringify(s1).slice(0, 600) });
  const snap = parse(s1);
  const list = Array.isArray(snap) ? snap : null;
  const trig = list?.find((c) => (c.label ?? '').includes('顧客の一覧を開く'));
  rec('trigger', { trig });
  if (trig) {
    const acted = await mcp('act', { steps: [{ ref: trig.ref, action: 'press', args: [] }] });
    rec('mcp-act-open', { r: JSON.stringify(acted).slice(0, 600) });
  }
  await page.waitForSelector('[data-slot="dialog-content"][data-open] .ssg-root [data-pane="center"].ssg-body-row');
  const gv = await mcp('customers_get_view', {});
  rec('mcp-get-view', { type: typeof gv.raw, head: JSON.stringify(gv).slice(0, 400) });
  const sv = await mcp('customers_set_view', { mode: 'replace', filters: [{ column: 'region', op: 'in', value: null, values: ['九州'], to: null }], sort: null, search: null, hide: [], show: [] });
  rec('mcp-set-view', { r: JSON.stringify(sv).slice(0, 400), counts: await page.evaluate(() => window.__app.customerGrid.current.getRowCounts()) });
  // 文字の入力(JSON の文字)も受けるか
  const svStr = await page.evaluate(async () => { const mc = document.modelContext; const t = (await mc.getTools()).find((x) => x.name === 'customers_get_view'); try { return await mc.executeTool(t, '{}'); } catch (e) { return 'threw ' + String(e); } });
  rec('mcp-string-input', { svStr: String(svStr).slice(0, 200) });
  // set_cells(確かめる)
  const pending = page.evaluate(async () => { const mc = document.modelContext; const t = (await mc.getTools()).find((x) => x.name === 'customers_set_cells'); return await mc.executeTool(t, { edits: [{ rowKey: 'C-0010', column: 'status', value: '休眠' }] }); });
  let confirmShown = false;
  try { await page.waitForSelector('[data-slot="alert-dialog-content"][data-open]', { timeout: 3000 }); confirmShown = true; } catch {}
  rec('mcp-confirm', { confirmShown, text: confirmShown ? await page.locator('[data-slot="alert-dialog-content"]').innerText() : null });
  if (confirmShown) await page.locator('[data-slot="alert-dialog-content"]').getByRole('button', { name: '書く' }).click();
  const scRes = await pending;
  rec('mcp-set-cells', { r: String(scRes).slice(0, 300), c10: await page.evaluate(() => window.__app.getCustomers().find((r) => r.id === 'C-0010').status) });
  // 「閉じる」台本の直後の get_view(閉じる途中)
  let b = await doneCount();
  await page.locator('[data-script="close"]').click();
  await waitDone(b);
  const closeLog = await page.evaluate(() => (window.__toolLog || []).slice(-3).map((e) => ({ n: e.name, out: JSON.stringify(e.output).slice(0, 200) })));
  rec('close-script', { closeLog });
  await page.waitForTimeout(500);
  rec('after-close', {
    dialogOpen: await page.evaluate(() => !!document.querySelector('[data-slot="dialog-content"][data-open]')),
    gridInDom: await page.evaluate(() => !!document.querySelector('[data-slot="dialog-content"] .ssg-root')),
    gv: JSON.stringify(await ex('customers_get_view', {})).slice(0, 300),
  });
  // keepMounted のとき: 閉じたまま書く・読む
  const closedWrite = await (async () => {
    const p = ex('customers_set_cells', { edits: [{ rowKey: 'C-0011', column: 'status', value: '休眠' }] });
    let shown = false;
    try { await page.waitForSelector('[data-slot="alert-dialog-content"][data-open]', { timeout: 3000 }); shown = true; } catch {}
    let confirmVisible = null;
    if (shown) { confirmVisible = await page.locator('[data-slot="alert-dialog-content"]').isVisible(); await page.screenshot({ path: __dirname + `/shots/11-closed-confirm${query ? '-keep' : ''}.png` }); await page.locator('[data-slot="alert-dialog-content"]').getByRole('button', { name: '書く' }).click({ timeout: 3000 }).catch((e) => { confirmVisible = 'click failed ' + String(e).slice(0, 200); }); }
    const r = await Promise.race([p, new Promise((res) => setTimeout(() => res('timeout 8s'), 8000))]);
    return { shown, confirmVisible, r: JSON.stringify(r).slice(0, 300) };
  })();
  rec('closed-write', closedWrite);
  rec('closed-read', { r: JSON.stringify(await ex('customers_read_rows', { start: 0, count: 2, columns: ['id', 'status'] })).slice(0, 400) });
  // 開き直し
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('[data-slot="dialog-content"][data-open] .ssg-root [data-pane="center"].ssg-body-row');
  await page.waitForTimeout(300);
  rec('reopen', {
    changes: await page.evaluate(() => { const c = window.__app.customerGrid.current.getChanges(); return { rowCount: c.rowCount, keys: c.rows.map((r) => r.rowKey) }; }),
    view: (await ex('customers_get_view', {})).view,
    counts: await page.evaluate(() => window.__app.customerGrid.current.getRowCounts()),
  });
  await page.screenshot({ path: __dirname + `/shots/11-reopen${query ? '-keep' : ''}.png` });
  out.logs = logs.filter((l) => l.type !== 'debug' && l.type !== 'info').map((l) => ({ type: l.type, text: l.text.slice(0, 300) }));
  save(`t11-mcp${query ? '-keep' : ''}.json`, out);
  await browser.close();
})();
