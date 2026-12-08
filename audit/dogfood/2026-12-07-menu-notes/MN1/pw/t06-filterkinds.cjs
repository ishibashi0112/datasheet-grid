const { open, menuItems, rightClick, click, clickMenu, bar, visibleRowKeys } = require('./common.cjs');
(async () => {
  const { browser, page, consoleMsgs } = await open();
  const F = () => page.evaluate(() => JSON.stringify(window.__mn1.grid().getState().filters));
  const items = async (rk, ck) => { await rightClick(page, rk, ck); const m = await menuItems(page); return m.filter((x) => x.includes('絞り込む')); };
  // 数値
  console.log('単価', await items('part-3', 'unitPrice'));
  await clickMenu(page, (await menuItems(page)).find((x) => x.includes('絞り込む')).split(' ')[0]);
  console.log('単価で絞り込み', await F(), await bar(page));
  // 日付(ほかの列の条件は残る?)
  let v = await visibleRowKeys(page);
  console.log('日付', await items(v[0], 'arrivalDate'));
  await clickMenu(page, (await menuItems(page)).find((x) => x.includes('絞り込む')).split(' ')[0]);
  console.log('日付で絞り込み', await F(), await bar(page));
  // 外す
  await page.evaluate(() => window.__mn1.grid().applyState({ filters: { globalText: '', columnFilters: {} } }));
  await page.waitForTimeout(300);
  // 空のセル(備考)
  console.log('空の備考', await items('part-1', 'memo'));
  await clickMenu(page, '空白で絞り込む');
  console.log('空白で絞り込み', await F(), await bar(page));
  v = await visibleRowKeys(page);
  const memoVals = await page.evaluate((ks) => ks.map((k) => window.__mn1.rows().find((r) => r.id === k)?.memo), v);
  console.log('見えている行の備考', JSON.stringify(memoVals.slice(0, 6)));
  await page.evaluate(() => window.__mn1.grid().applyState({ filters: { globalText: '', columnFilters: {} } }));
  await page.waitForTimeout(300);
  // テキスト(品名)
  console.log('品名', await items('part-2', 'name'));
  await clickMenu(page, '「歯付きワッシャー 70型」で絞り込む');
  console.log('品名で絞り込み', await F(), await bar(page));
  // 状態(右に固定)
  v = await visibleRowKeys(page);
  console.log('状態', await items(v[0], 'status'));
  await clickMenu(page, (await menuItems(page)).find((x) => x.includes('絞り込む')).split(' ')[0]);
  console.log('状態で絞り込み', await F(), await bar(page));
  await page.screenshot({ path: '../shots/12-two-filters.png' });
  // 同じ列でもう一度別の値 → 置き換え
  await page.evaluate(() => window.__mn1.grid().applyState({ filters: { globalText: '', columnFilters: {} } }));
  await page.waitForTimeout(300);
  await rightClick(page, 'part-1', 'category');
  await clickMenu(page, '「ばね」で絞り込む');
  await page.evaluate(() => window.__mn1.grid().applyState({ filters: { columnFilters: { category: { kind: 'set', values: ['ばね', 'ナット'] } } } }));
  await page.waitForTimeout(300);
  v = await visibleRowKeys(page);
  const cat = await page.evaluate((k) => window.__mn1.rows().find((r) => r.id === k)?.category, v[1]);
  console.log('2 つ選んだ set で', cat, 'を右クリック', await items(v[1], 'category'));
  await clickMenu(page, `「${cat}」で絞り込む`);
  console.log('置き換え後', await F());
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
