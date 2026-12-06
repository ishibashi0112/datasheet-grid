const P = require('./pglib.cjs');
(async () => {
  const { browser, page, msgs } = await P.open(5686, 'orders', { query: 'delay=1500&bar=default' });
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('pg6-orders-state', JSON.stringify({ version: 2, columnWidths: {}, filters: { globalText: '', columnFilters: {} }, sort: [], page: 2, pageSize: 100 })); });
  await page.reload();
  await page.waitForTimeout(300);
  // 読み込み中に列の幅を変える(見出しの右端を引く)
  const hdr = page.getByRole('columnheader', { name: /^顧客/ }).first();
  const hb = await hdr.boundingBox();
  await page.mouse.move(hb.x + hb.width - 2, hb.y + hb.height / 2);
  await page.mouse.down();
  await page.mouse.move(hb.x + hb.width + 40, hb.y + hb.height / 2, { steps: 5 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  console.log('saved during loading', await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('pg6-orders-state')); return { page: s.page, pageSize: s.pageSize, w: s.columnWidths }; }));
  console.log((await P.takeLog(page)).filter((l) => l.name !== 'canEditCell').map((l) => l.name + JSON.stringify(l.data?.page)));
  // ここでユーザーが閉じたとする → 開き直す
  await page.reload();
  await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
  await page.waitForTimeout(500);
  console.log('after reopen', await P.pageInfo(page));
  await browser.close();
})();
