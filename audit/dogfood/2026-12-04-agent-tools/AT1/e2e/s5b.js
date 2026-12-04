const { open, ask, toolsSince } = require('./lib');
const count = (page) => page.evaluate(() => window.__log.filter((e) => e.kind === 'agentTools').length);
async function callWithConfirm(page, call, answer = '書く') {
  const start = await page.evaluate(() => window.__log.length);
  const r = await ask(page, '/call ' + JSON.stringify(call));
  if (r.dialog) {
    const summary = await page.getByTestId('confirm-summary').textContent();
    await page.getByRole('button', { name: answer }).click();
    for (let i = 0; i < 50; i++) { await page.waitForTimeout(200); const t = await toolsSince(page, start); if (t.length) return { summary, out: t[0].output }; }
  }
  return { out: r.tools[0]?.output };
}
(async () => {
  const { browser, page, logs } = await open();
  await page.locator('[data-ssg-col-key="price"][role="columnheader"]').hover();
  await page.getByRole('button', { name: '単価 の列メニュー' }).click();
  await page.getByRole('menuitem', { name: '列の表示' }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: '../shots/s5-colvis.png' });
  const panelText = await page.evaluate(() => document.querySelector('[role="dialog"]')?.innerText?.slice(0, 500));
  console.log('panel:', panelText);
  // 単価のチェックを外す
  const cb = page.getByRole('button', { name: '単価', exact: true, pressed: true });
  console.log('checkbox count', await cb.count());
  if (await cb.count()) { await cb.first().click(); await page.waitForTimeout(400); }
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  const order = await page.evaluate(() => [...document.querySelectorAll('[role="columnheader"][data-ssg-col-key]')].map((e) => e.dataset.ssgColKey));
  console.log('shown cols', order.join(','), 'agentTools:', await count(page));
  const r2 = await ask(page, '/call {"name":"inventory_get_view","input":{}}');
  console.log('get_view after hide:', JSON.stringify(r2.tools[0].output.columns.map((l) => l.slice(0, 30))), JSON.stringify(r2.tools[0].output.view));
  const r3 = await ask(page, '/call {"name":"inventory_read_rows","input":{"start":0,"count":1,"columns":null}}');
  console.log('read_rows null after hide:', JSON.stringify(r3.tools[0].output));
  const r3b = await ask(page, '/call {"name":"inventory_read_rows","input":{"start":0,"count":1,"columns":["price"]}}');
  console.log('read_rows price after hide:', JSON.stringify(r3b.tools[0].output));
  const r4 = await callWithConfirm(page, { name: 'inventory_set_cells', input: { edits: [{ rowKey: 1, column: 'price', value: '999' }] } });
  console.log('set_cells price after hide:', JSON.stringify(r4));
  const r5 = await ask(page, '/call {"name":"inventory_set_view","input":{"mode":"replace","filters":[{"column":"price","op":">","value":"29000","values":null,"to":null}],"sort":null,"search":null,"hide":[],"show":[]}}');
  console.log('set_view price after hide:', JSON.stringify(r5.tools[0].output));
  console.log(logs.join('\n'));
  await browser.close();
})();
