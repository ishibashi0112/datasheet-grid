const { open, save } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '?sameName=1' });
  await page.waitForTimeout(800);
  const r = await page.evaluate(async () => ({
    registered: window.__registered,
    names: (await document.modelContext.getTools()).map((t) => t.name),
    hint: document.querySelector('.hint')?.textContent,
    collisions: window.__assistant.collisions,
  }));
  // WebMCP の customers_set_cells はどちらの表に書くか
  const w = await page.evaluate(async () => { const mc = document.modelContext; const t = (await mc.getTools()).find((x) => x.name === 'customers_get_view'); return String(await mc.executeTool(t, {})).slice(0, 200); });
  const out = { ...r, mcpGetViewColumns: w, logs: logs.filter((l) => !['debug', 'info'].includes(l.type)).map((l) => l.type + ': ' + l.text.slice(0, 300)) };
  console.log(JSON.stringify(out, null, 1));
  save('t15-samename.json', out);
  await browser.close();
})();
