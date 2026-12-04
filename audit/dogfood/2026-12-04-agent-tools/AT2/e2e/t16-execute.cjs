const { open, call, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page, logs } = await open('http://localhost:5682/?confirm=0');
  await page.evaluate(() => { window.__server.readFail = 'never'; window.__server.writeFail = 'never'; });
  await sleep(800);
  const r = await page.evaluate(async () => {
    const t = window.__app.agentTools;
    const out = {};
    out.jsonString = await t.execute('orders_read_rows', '{"start":0,"count":1,"columns":["orderNo"]}');
    out.badJson = await t.execute('orders_read_rows', '{start:0');
    out.unknown = await t.execute('orders_delete_everything', {});
    const c = new AbortController(); c.abort();
    out.aborted = await t.execute('orders_get_view', {}, { signal: c.signal }).catch((e) => 'THROW ' + e.name);
    out.defsSerializable = JSON.stringify(t.definitions).length;
    out.defNames = t.definitions.map((d) => d.name);
    out.toolsKeys = Object.keys(t.tools[0]);
    out.badSetView = await t.execute('orders_set_view', { mode: 'replace', filters: [{ column: 'status', op: 'in', value: null, values: ['Delivered'], to: null }, { column: 'amount', op: 'contains', value: 'x', values: null, to: null }], sort: [{ column: 'nope', direction: 'asc' }], search: null, hide: [], show: [] });
    return out;
  });
  console.log(J(r));
  await browser.close();
})();
