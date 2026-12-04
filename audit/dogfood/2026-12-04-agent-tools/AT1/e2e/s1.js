const fs = require('fs');
const { open, ask } = require('./lib');
(async () => {
  const { browser, page, logs, chatBodies } = await open();
  const r = await ask(page, '在庫 10 以下の東京の品を少ない順に');
  console.log('REPLY:', r.reply);
  for (const t of r.tools) console.log('TOOL', t.name, JSON.stringify(t.input), '\n  =>', JSON.stringify(t.output).slice(0, 3000));
  const state = await page.evaluate(() => window.__grid.getState());
  console.log('STATE filters', JSON.stringify(state.filters ?? state.columnFilters), 'sort', JSON.stringify(state.sort ?? state.sorting));
  console.log('counts', JSON.stringify(await page.evaluate(() => window.__grid.getRowCounts())));
  console.log('chat requests:', chatBodies.length, chatBodies.map((b) => b.messages.length));
  await page.screenshot({ path: '../shots/s1.png' });
  console.log(logs.join('\n'));
  await browser.close();
})();
