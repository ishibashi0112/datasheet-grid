const { open, cellCenter, waitLoaded, menuItems } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  await page.evaluate(() => window.__app.setNotes((list) => [...list, { rowKey: '8', columnKey: 'name', text: '文字のキーのメモ' }]));
  await page.waitForTimeout(300);
  console.log('文字のキー "8" の印:', await page.evaluate(() => document.querySelector('[role="row"][data-row-key="8"] [data-ssg-col-key="name"]').className));
  const c = await cellCenter(page, 8, 'name');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(200);
  console.log('メニュー:', JSON.stringify((await menuItems(page)).filter((t) => t.includes('メモ'))));
  await page.keyboard.press('Escape');
  console.log('export notes for row 8:', JSON.stringify(await page.evaluate(() => { const d = window.__app.gridRef.current.getExportData({ includeNotes: true, includeRowKeys: true, rows: { start: 7, count: 1 } }); return d.notes; })));
  console.log(logs.join('\n'));
  await browser.close();
})();
