const { open, save } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '?sameName=1' });
  await page.waitForTimeout(800);
  const r = await page.evaluate(async () => {
    const mc = document.modelContext; const tools = await mc.getTools();
    const call = async (n, i) => { const t = tools.find((x) => x.name === n); return t ? String(await mc.executeTool(t, i)).slice(0, 220) : 'missing'; };
    return {
      get_view: await call('customers_get_view', {}),
      set_view: await call('customers_set_view', { mode: 'replace', filters: [], sort: null, search: null, hide: [], show: [] }),
      go_to_row: await call('customers_go_to_row', { rowKey: 5003, index: null, column: null }),
      read_rows: await call('customers_read_rows', { start: 0, count: 1, columns: null }),
      set_cells_desc: tools.find((x) => x.name === 'customers_set_cells').description.slice(0, 200),
      get_view_desc: tools.find((x) => x.name === 'customers_get_view').description.slice(0, 200),
      read_rows_desc: tools.find((x) => x.name === 'customers_read_rows').description.slice(0, 200),
    };
  });
  r.registered = await page.evaluate(() => window.__registered);
  r.logs = logs.filter((l) => !['debug', 'info'].includes(l.type)).map((l) => l.type + ': ' + l.text.slice(0, 300));
  console.log(JSON.stringify(r, null, 1));
  save('t15c-mix.json', r);
  await browser.close();
})();
