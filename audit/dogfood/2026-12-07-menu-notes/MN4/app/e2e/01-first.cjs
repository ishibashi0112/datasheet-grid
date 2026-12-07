const { open, waitLoaded, menuItems } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/01-first.png' });
  const defs = await page.evaluate(() => window.__app.agentTools.definitions.map((d) => ({ name: d.name, schema: JSON.stringify(d.inputSchema).slice(0, 600) })));
  console.log(JSON.stringify(defs, null, 1));
  // DOM のセルの属性を見る
  const cellAttrs = await page.evaluate(() => {
    const cell = document.querySelector('[role="gridcell"]');
    return cell ? [...cell.attributes].map((a) => `${a.name}=${a.value}`) : null;
  });
  console.log(cellAttrs);
  const rowAttrs = await page.evaluate(() => {
    const row = document.querySelector('[role="row"][data-row-key]') || document.querySelector('[role="row"]:nth-child(3)');
    return row ? [...row.attributes].map((a) => `${a.name}=${a.value}`) : null;
  });
  console.log(rowAttrs);
  console.log(logs.join('\n'));
  await browser.close();
})();
