const { open, call, shot, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
const names = (page) => page.evaluate(async () => (await document.modelContext.getTools()).map((t) => t.name));
(async () => {
  for (const strict of ['1', '0']) {
    const { browser, page, logs } = await open(`http://localhost:5682/?confirm=0&strict=${strict}`);
    await sleep(800);
    console.log(`== strict=${strict}: tools`, J(await names(page)), 'agentTools objects created:', await page.evaluate(() => window.__agentToolsVersions.length), 'distinct:', await page.evaluate(() => new Set(window.__agentToolsVersions).size));
    console.log('   warnings:', logs.filter((l) => l.includes('registerGridAgentTools')).length);
    await browser.close();
  }
  const { browser, page, logs } = await open('http://localhost:5682/?confirm=0');
  await page.evaluate(() => { window.__server.readFail = 'never'; });
  await sleep(800);
  // raw executeTool string
  const raw = await page.evaluate(async () => { const t = (await document.modelContext.getTools()).find((x) => x.name === 'orders_go_to_row'); return await document.modelContext.executeTool(t, { rowKey: 2, index: null, column: 'memo' }); });
  console.log('raw executeTool result:', typeof raw, raw);
  // executeTool with a JSON string input / missing fields / wrong types
  const odd = await page.evaluate(async () => {
    const tools = await document.modelContext.getTools();
    const t = tools.find((x) => x.name === 'orders_read_rows');
    const out = {};
    for (const [k, input] of Object.entries({ missingFields: {}, wrongType: { start: 'abc', count: 2, columns: null }, extra: { start: 0, count: 1, columns: null, foo: 1 } })) {
      try { out[k] = await document.modelContext.executeTool(t, input); } catch (e) { out[k] = 'THROW ' + e.name + ': ' + e.message; }
    }
    return out;
  });
  console.log('odd inputs:', J(odd));
  // register the same tools a second time (same names)
  logs.length = 0;
  const second = await page.evaluate(async () => {
    const mod = await import('/node_modules/.vite/deps/@ishibashi0112_spreadsheet-grid_ai.js');
    const c = new AbortController();
    const ok = await mod.registerGridAgentTools(window.__app.agentTools, { signal: c.signal });
    const n = (await document.modelContext.getTools()).length;
    c.abort();
    const n2 = (await document.modelContext.getTools()).length;
    return { ok, n, afterAbortOfSecond: n2 };
  }).catch((e) => 'ERR ' + e.message);
  console.log('second registration with same names:', J(second), 'tools now', J(await names(page)));
  console.log('   warnings:', J(logs.filter((l) => l.includes('register')).map((l) => l.split('\n')[0])));
  // hide the grid only (tools stay registered, ref is null)
  await page.click('[data-testid=toggle-grid]');
  await sleep(300);
  console.log('grid hidden: tools', J(await names(page)));
  console.log('   get_view', J(await call(page, 'orders_get_view', {})));
  console.log('   set_cells', J(await call(page, 'orders_set_cells', { edits: [{ rowKey: 1, column: 'memo', value: 'x' }] })));
  await page.click('[data-testid=toggle-grid]');
  await page.waitForFunction(() => document.querySelectorAll('[data-row-key]').length > 5);
  console.log('grid shown again: get_view counts', J((await call(page, 'orders_get_view', {})).rowCounts));
  // unmount the whole panel
  await page.click('[data-testid=toggle-panel]');
  await sleep(300);
  console.log('panel closed: tools', J(await names(page)));
  await page.click('[data-testid=toggle-panel]');
  await page.waitForSelector('.ssg-root');
  await sleep(800);
  console.log('panel reopened: tools', J(await names(page)), 'read', J((await call(page, 'orders_read_rows', { start: 0, count: 1, columns: ['orderNo'] })).rows));
  // resize a column with the mouse -> onColumnsChange -> new tools -> re-register
  logs.length = 0;
  const before = await page.evaluate(() => window.__agentToolsVersions.length);
  const hdr = await page.locator('[role=columnheader]', { hasText: 'Customer' }).first().boundingBox();
  await page.mouse.move(hdr.x + hdr.width - 2, hdr.y + hdr.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(hdr.x + hdr.width - 2 + i * 6, hdr.y + hdr.height / 2);
  await page.mouse.up();
  await sleep(500);
  const after = await page.evaluate(() => window.__agentToolsVersions.length);
  console.log('column resize: agentTools re-created', after - before, 'times; tools', J(await names(page)));
  console.log('   warnings:', J(logs.filter((l) => l.includes('register')).map((l) => l.split('\n')[0])));
  // execute a tool on the stale (old) agentTools object after columns changed
  console.log('   call via WebMCP after resize', J((await call(page, 'orders_get_view', {})).rowCounts));
  await shot(page, 't8');
  console.log('ALL LOGS:\n' + logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n').slice(0, 2000));
  await browser.close();
})();
