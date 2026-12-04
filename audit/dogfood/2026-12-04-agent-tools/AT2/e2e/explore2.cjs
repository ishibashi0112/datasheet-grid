const { open, call, shot, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await sleep(1500);
  const t = await page.evaluate(async () => {
    const tools = await document.modelContext.getTools();
    const first = tools[0];
    const proto = Object.getPrototypeOf(first);
    return {
      protoKeys: Object.getOwnPropertyNames(proto),
      ownKeys: Object.keys(first),
      list: tools.map((x) => { const o = {}; for (const k of Object.getOwnPropertyNames(proto)) { if (k !== 'constructor') { try { o[k] = x[k]; } catch (e) { o[k] = 'ERR ' + e.message; } } } return o; }),
    };
  });
  require('fs').writeFileSync(__dirname + '/../out-tools.json', JSON.stringify(t, null, 2));
  console.log(JSON.stringify(t.protoKeys), JSON.stringify(t.ownKeys));
  for (const x of t.list) console.log(x.name, JSON.stringify(x.annotations ?? null), String(x.description).slice(0, 200));
  const gv = await call(page, 'orders_get_view', {});
  console.log('get_view:', JSON.stringify(gv, null, 1));
  console.log('LOGS:\n' + logs.filter(l => !l.includes('[vite]')).join('\n'));
  await browser.close();
})();
