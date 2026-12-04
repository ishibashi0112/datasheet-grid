// Minimal: register fresh tools and abort right away (what an effect cleanup does)
const { open, sleep } = require('./lib.cjs');
const J = (x) => JSON.stringify(x);
(async () => {
  const { browser, page, logs } = await open('http://localhost:5682/?strict=0');
  await sleep(500);
  logs.length = 0;
  const r = await page.evaluate(async () => {
    const mod = await import('/node_modules/.vite/deps/@ishibashi0112_spreadsheet-grid_ai.js');
    const tools = mod.createGridAgentTools({ grid: () => null, columns: [{ key: 'a', title: 'A', width: 100 }], name: 'probe' });
    const c = new AbortController();
    const p = mod.registerGridAgentTools(tools, { signal: c.signal });
    c.abort();
    const ok = await p;
    await new Promise((r) => setTimeout(r, 100));
    return { ok, left: (await document.modelContext.getTools()).map((t) => t.name).filter((n) => n.startsWith('probe')) };
  });
  console.log(J(r));
  console.log(logs.map((l) => l.split('\n').slice(0, 2).join(' | ')).join('\n'));
  await browser.close();
})();
