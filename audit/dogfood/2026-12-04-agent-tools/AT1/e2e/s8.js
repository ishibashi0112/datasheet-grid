const { open, ask, toolsSince } = require('./lib');
(async () => {
  const { browser, page, logs } = await open();
  await page.waitForFunction(() => window.__agentTools);
  const ex = (name, input) => page.evaluate(([n, i]) => window.__agentTools.execute(n, i), [name, input]);
  console.log('unknown tool:', JSON.stringify(await ex('inventory_nope', {})));
  console.log('string input:', JSON.stringify(await ex('inventory_read_rows', '{"start":0,"count":1,"columns":["code"]}')));
  console.log('rowKey "235" string:', JSON.stringify(await ex('inventory_go_to_row', { rowKey: '235', index: null, column: 'name' })));
  console.log('rowKey " 235" space:', JSON.stringify(await ex('inventory_go_to_row', { rowKey: ' 235', index: null, column: 'name' })));
  console.log('index -1:', JSON.stringify(await ex('inventory_go_to_row', { rowKey: null, index: -1, column: null })));
  console.log('index 3000:', JSON.stringify(await ex('inventory_go_to_row', { rowKey: null, index: 3000, column: null })));
  console.log('index 1.5:', JSON.stringify(await ex('inventory_go_to_row', { rowKey: null, index: 1.5, column: null })));
  console.log('read_rows count 0:', JSON.stringify(await ex('inventory_read_rows', { start: 0, count: 0, columns: ['code'] })));
  const big = await ex('inventory_read_rows', { start: 0, count: 500, columns: ['code'] });
  console.log('read_rows count 500 -> rows', big.rows.length, 'more', big.more);
  console.log('read_rows columns []:', JSON.stringify(await ex('inventory_read_rows', { start: 0, count: 1, columns: [] })));
  console.log('read_rows title:', JSON.stringify(await ex('inventory_read_rows', { start: 0, count: 1, columns: ['品名'] })));
  // 6 列に書く confirm の summary と edits
  await page.evaluate(() => { window.__confirmSeen = []; });
  const p = page.evaluate(() => window.__agentTools.execute('inventory_set_cells', { edits: [
    { rowKey: 1, column: 'name', value: 'n1' }, { rowKey: 1, column: 'warehouse', value: '大阪' }, { rowKey: 1, column: 'stock', value: '1' },
    { rowKey: 1, column: 'price', value: '10' }, { rowKey: 1, column: 'status', value: '廃番' }, { rowKey: 1, column: 'code', value: 'zz' }, { rowKey: 99999, column: 'name', value: 'x' } ] }));
  await page.waitForSelector('[role="dialog"][aria-modal="true"]');
  console.log('6 distinct cols summary:', await page.getByTestId('confirm-summary').textContent());
  console.log('confirm log', JSON.stringify(await page.evaluate(() => window.__log.filter((e) => e.kind === 'confirm').slice(-1)[0].data)));
  await page.getByRole('button', { name: 'やめる' }).click();
  console.log('=>', JSON.stringify(await p));
  // 7 列 = 品名 x2 行で列は同じ → 何列出るか(重複列は 1 回?)
  // 平行: 1 回の答えで set_cells を 2 つ(confirm が 2 つ同時に来る)
  const start = await page.evaluate(() => window.__log.length);
  const before = await page.evaluate(() => window.__log.filter((e) => e.kind === 'rowsChange').length);
  await page.getByLabel('在庫について頼む').fill('/multi ' + JSON.stringify([
    { name: 'inventory_set_cells', input: { edits: [{ rowKey: 1, column: 'name', value: 'A1' }] } },
    { name: 'inventory_set_cells', input: { edits: [{ rowKey: 2, column: 'name', value: 'B2' }] } },
  ]));
  await page.keyboard.press('Enter');
  for (let i = 0; i < 3; i++) {
    try { await page.waitForSelector('[role="dialog"][aria-modal="true"]', { timeout: 4000 }); } catch { console.log('no more dialog'); break; }
    console.log('dialog', i, await page.getByTestId('confirm-summary').textContent());
    await page.getByRole('button', { name: '書く' }).click();
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(3000);
  console.log('tools:', JSON.stringify(await toolsSince(page, start)));
  console.log('rowsChange', (await page.evaluate(() => window.__log.filter((e) => e.kind === 'rowsChange').length)) - before);
  console.log('status', await page.evaluate(() => document.querySelector('button[type=submit]').disabled));
  const last = await page.evaluate(() => { const m = document.querySelectorAll('[data-role="assistant"]'); return m[m.length - 1].innerText.slice(-400); });
  console.log('last assistant:', last);
  await page.screenshot({ path: '../shots/s8-multi.png' });
  console.log(logs.join('\n'));
  await browser.close();
})();
