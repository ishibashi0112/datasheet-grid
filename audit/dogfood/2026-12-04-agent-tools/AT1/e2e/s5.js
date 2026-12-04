const { open, ask } = require('./lib');
const count = (page) => page.evaluate(() => window.__log.filter((e) => e.kind === 'agentTools').length);
(async () => {
  const { browser, page, logs, chatBodies } = await open();
  console.log('agentTools after load:', await count(page));
  // 列幅を変える(品名の右端をドラッグ)
  const h = page.locator('[data-ssg-col-key="name"][role="columnheader"]');
  const box = await h.boundingBox();
  const rx = box.x + box.width - 2, ry = box.y + box.height / 2;
  await page.mouse.move(rx, ry);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(rx + i * 8, ry);
  await page.mouse.up();
  await page.waitForTimeout(500);
  const w = (await h.boundingBox()).width;
  console.log('name width', box.width, '->', w, 'agentTools:', await count(page));
  console.log('state.columnWidths', JSON.stringify((await page.evaluate(() => window.__grid.getState())).columnWidths));
  // 列を入れ替える(倉庫の grip を 単価の右へ)
  const grip = page.locator('[data-ssg-col-key="warehouse"] .ssg-header-grip');
  await page.locator('[data-ssg-col-key="warehouse"][role="columnheader"]').hover();
  const gb = await grip.boundingBox();
  const target = await page.locator('[data-ssg-col-key="price"][role="columnheader"]').boundingBox();
  await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2);
  await page.mouse.down();
  for (let i = 1; i <= 15; i++) await page.mouse.move(gb.x + (target.x + target.width - 10 - gb.x) * i / 15, gb.y + gb.height / 2);
  await page.mouse.up();
  await page.waitForTimeout(800);
  const order = await page.evaluate(() => [...document.querySelectorAll('[role="columnheader"][data-ssg-col-key]')].map((e) => e.dataset.ssgColKey));
  console.log('order', order.join(','), 'agentTools:', await count(page));
  await page.screenshot({ path: '../shots/s5-reordered.png' });
  // 道具は並べ替えた後の列で動くか(get_view と read_rows の列の順)
  const r = await ask(page, '/call {"name":"inventory_read_rows","input":{"start":0,"count":1,"columns":null}}');
  console.log('read_rows after reorder:', JSON.stringify(r.tools[0].output));
  const lastBody = chatBodies[chatBodies.length - 1];
  console.log('defs sent in last request:', lastBody.tools.map((t) => t.name).join(','));
  // 列メニューで単価を隠す
  await page.locator('[data-ssg-col-key="price"][role="columnheader"]').hover();
  await page.getByRole('button', { name: '単価 の列メニュー' }).click();
  await page.waitForTimeout(300);
  const items = await page.locator('[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]').allTextContents();
  console.log('menu items', items.join(' | '));
  const hide = page.getByRole('menuitem', { name: /隠す|非表示/ });
  if (await hide.count()) { await hide.first().click(); await page.waitForTimeout(500); }
  console.log('agentTools after hide:', await count(page));
  const r2 = await ask(page, '/call {"name":"inventory_get_view","input":{}}');
  console.log('get_view after hide:', JSON.stringify(r2.tools[0].output.columns), JSON.stringify(r2.tools[0].output.view));
  const r3 = await ask(page, '/call {"name":"inventory_read_rows","input":{"start":0,"count":1,"columns":["price"]}}');
  console.log('read_rows price after hide:', JSON.stringify(r3.tools[0].output));
  const r4 = await ask(page, '/call {"name":"inventory_set_cells","input":{"edits":[{"rowKey":1,"column":"price","value":"999"}]}}');
  console.log('set_cells price after hide:', JSON.stringify(r4.tools[0].output));
  console.log('agentTools total:', await count(page));
  console.log(logs.join('\n'));
  await browser.close();
})();
