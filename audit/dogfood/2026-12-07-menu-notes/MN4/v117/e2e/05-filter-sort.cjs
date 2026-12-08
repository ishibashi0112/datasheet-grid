const { open, cellCenter, waitLoaded, menuItems, clickMenu } = require('./lib.cjs');
const lastQuery = (page) => page.evaluate(() => { const l = window.__app.serverLog.filter((e) => e.type === 'getRows' && e.result === 'ok'); return l.length ? { q: l.at(-1).query, total: l.at(-1).total, n: l.length } : null; });
const state = (page) => page.evaluate(() => { const s = window.__app.gridRef.current.getState(); return { filters: s.columnFilters ?? s.filters, sort: s.sort, counts: window.__app.gridRef.current.getRowCounts() }; });
async function rc(page, rowKey, col) { const c = await cellCenter(page, rowKey, col); await page.mouse.click(c.x, c.y, { button: 'right' }); await page.waitForTimeout(200); }
async function firstRowKeys(page, n = 5) { return page.evaluate((n) => [...document.querySelectorAll('[role="row"][data-pane="left"][data-row-key]')].slice(0, n).map((r) => r.getAttribute('data-row-key')), n); }
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  // 地域(set の列)で絞り込む
  await rc(page, 10, 'region');
  await clickMenu(page, '「関東」で絞り込む');
  await page.waitForTimeout(1500); await waitLoaded(page);
  console.log('1 地域=関東:', JSON.stringify(await lastQuery(page)), JSON.stringify(await state(page)));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/05-filter-region.png' });
  // 続けてランクで絞り込む(ほかの列の条件は残る)
  const keys = await firstRowKeys(page);
  await rc(page, keys[0], 'rank');
  const items = await menuItems(page);
  const fb = items.find((t) => t.includes('で絞り込む'));
  console.log('   ランクのメニュー:', fb);
  await page.getByRole('menuitem', { name: /で絞り込む/ }).click();
  await page.waitForTimeout(1500); await waitLoaded(page);
  console.log('2 + ランク:', JSON.stringify(await lastQuery(page)), JSON.stringify(await state(page)));
  // 与信限度額(number)
  let ks = await firstRowKeys(page);
  await rc(page, ks[1], 'creditLimit');
  await page.getByRole('menuitem', { name: /で絞り込む/ }).click();
  await page.waitForTimeout(1500); await waitLoaded(page);
  console.log('3 + 与信:', JSON.stringify(await lastQuery(page)), JSON.stringify(await state(page)));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/05-filter-3.png' });
  // 並べ替え: 顧客名 昇順
  ks = await firstRowKeys(page);
  await rc(page, ks[0], 'name');
  await clickMenu(page, '昇順で並び替え');
  await page.waitForTimeout(1500); await waitLoaded(page);
  console.log('4 顧客名 昇順:', JSON.stringify((await lastQuery(page)).q.sort), JSON.stringify((await state(page)).sort));
  ks = await firstRowKeys(page);
  await rc(page, ks[0], 'name');
  console.log('   並べた後のメニュー:', JSON.stringify(await menuItems(page)));
  await clickMenu(page, '昇順で並び替え');
  await page.waitForTimeout(1500); await waitLoaded(page);
  console.log('5 同じ向きをもう一度:', JSON.stringify((await lastQuery(page)).q.sort), JSON.stringify((await state(page)).sort));
  ks = await firstRowKeys(page);
  await rc(page, ks[0], 'creditLimit');
  await clickMenu(page, '降順で並び替え');
  await page.waitForTimeout(1500); await waitLoaded(page);
  console.log('6 与信 降順:', JSON.stringify((await lastQuery(page)).q.sort), 'rows:', await page.evaluate(() => [...document.querySelectorAll('[role="row"][data-pane="center"][data-row-key]')].slice(0, 4).map((r) => r.querySelector('[data-ssg-col-key="creditLimit"]')?.textContent)));
  // 空白で絞り込む(最終取引日)
  await page.evaluate(() => window.__app.gridRef.current.applyState({ filters: { globalText: '', columnFilters: {} }, sort: [] }));
  await page.waitForTimeout(1500); await waitLoaded(page);
  console.log('7 applyState で外す:', JSON.stringify(await lastQuery(page)), JSON.stringify(await state(page)));
  await rc(page, 17, 'lastOrderAt');
  await clickMenu(page, '空白で絞り込む');
  await page.waitForTimeout(1500); await waitLoaded(page);
  console.log('8 最終取引日 空白:', JSON.stringify(await lastQuery(page)));
  ks = await firstRowKeys(page);
  console.log('   rows:', ks, await page.evaluate(() => [...document.querySelectorAll('[role="row"][data-pane="center"][data-row-key]')].slice(0, 3).map((r) => r.querySelector('[data-ssg-col-key="lastOrderAt"]')?.textContent)));
  // 日付の値で絞り込む
  await page.evaluate(() => window.__app.gridRef.current.applyState({ filters: { globalText: '', columnFilters: {} } }));
  await page.waitForTimeout(1500); await waitLoaded(page);
  await rc(page, 3, 'lastOrderAt');
  await page.getByRole('menuitem', { name: /で絞り込む/ }).click();
  await page.waitForTimeout(1500); await waitLoaded(page);
  console.log('9 最終取引日 =2026-03-06:', JSON.stringify(await lastQuery(page)));
  // 顧客番号(読み取り専用の text)
  await page.evaluate(() => window.__app.gridRef.current.applyState({ filters: { globalText: '', columnFilters: {} } }));
  await page.waitForTimeout(1500); await waitLoaded(page);
  await rc(page, 7, 'code');
  await page.getByRole('menuitem', { name: /で絞り込む/ }).click();
  await page.waitForTimeout(1500); await waitLoaded(page);
  console.log('10 顧客番号:', JSON.stringify(await lastQuery(page)));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/05-filter-code.png' });
  // 列見出しのフィルター画面を開いてみる(状態の見え方)
  console.log('unknownFilters:', await page.evaluate(() => window.__app.unknownFilters.slice(0, 3)));
  console.log(logs.join('\n'));
  await browser.close();
})();
