const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 500 }, deviceScaleFactor: 1 });
  await page.goto('http://localhost:3681/repro', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__agentTools && window.__grid);
  const ex = (name, input) => page.evaluate(([n, i]) => window.__agentTools.execute(n, i), [name, input]);
  console.log(' set_cells ->', JSON.stringify(await ex('grid_set_cells', { edits: [
    { rowKey: 1, column: 'name', value: 'x' }, { rowKey: 1, column: 'qty', value: '9' }, { rowKey: 1, column: 'status', value: '処理済み' },
    { rowKey: 1, column: 'a', value: 'A' }, { rowKey: 1, column: 'b', value: 'B' }, { rowKey: 1, column: 'c', value: 'C' } ] })));
  console.log(' summary ->', JSON.stringify(await page.evaluate(() => window.__summaries)));
  console.log(' only unchanged ->', JSON.stringify(await ex('grid_set_cells', { edits: [{ rowKey: 2, column: 'name', value: 'みかん' }] })));
  console.log(' summary ->', JSON.stringify(await page.evaluate(() => window.__summaries)));
  console.log(' missing row ->', JSON.stringify(await ex('grid_set_cells', { edits: [{ rowKey: 77, column: 'name', value: 'z' }] })));
  console.log(' go_to missing ->', JSON.stringify(await ex('grid_go_to_row', { rowKey: 77, index: null, column: null })));
  await browser.close();
})();
