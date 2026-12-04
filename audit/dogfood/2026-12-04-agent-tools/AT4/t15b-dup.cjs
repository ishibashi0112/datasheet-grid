const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open({ query: '?sameName=1' });
  await page.waitForTimeout(800);
  const r = await page.evaluate(async () => {
    const mc = document.modelContext;
    const res = {};
    try { const x = mc.registerTool({ name: 'customers_get_view', description: 'dup', inputSchema: { type: 'object', properties: {} }, execute: async () => 'dup' }); res.ret = String(x); if (x && x.then) { try { await x; res.awaited = 'resolved'; } catch (e) { res.awaited = 'rejected ' + String(e); } } } catch (e) { res.threw = String(e); }
    const t = (await mc.getTools()).filter((x) => x.name === 'customers_get_view');
    res.count = t.length; res.desc = t.map((x) => x.description.slice(0, 80));
    return res;
  });
  console.log(JSON.stringify(r, null, 1));
  await browser.close();
})();
