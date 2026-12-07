const { open, menuItems, rightClick, click, clickMenu, logSince, logLen, bar } = require('./common.cjs');
(async () => {
  const { browser, page, consoleMsgs } = await open();
  const R = () => page.evaluate(() => window.__mn1.rows());
  const ids = async () => (await R()).map((r) => r.id);
  const ids0 = await ids();
  const around = (arr, id, k = 3) => { const i = arr.indexOf(id); return arr.slice(Math.max(0, i - k), i + k + 1); };
  const viewKeys = () => require('./common.cjs').visibleRowKeys(page);
  // 単価を降順で並び替え(メニュー)
  await rightClick(page, 'part-2', 'unitPrice');
  await clickMenu(page, '降順で並び替え');
  await page.waitForTimeout(400);
  console.log('state.sort', JSON.stringify(await page.evaluate(() => window.__mn1.grid().getState().sort)));
  let v = await viewKeys();
  console.log('並べ替え後の見えている行', v.slice(0, 8));
  // 見えている 2 行目と 3 行目を選んで「下に 2 行を挿入」
  const t1 = v[1], t2 = v[2];
  await click(page, t1, 'name');
  await click(page, t2, 'name', { shift: true });
  await rightClick(page, t2, 'name');
  console.log(JSON.stringify(await menuItems(page)));
  await clickMenu(page, '下に 2 行を挿入');
  await page.waitForTimeout(300);
  let a = await ids();
  console.log('対象', t1, t2, 'rows の中: t1 周り', around(a, t1, 2), 't2 周り', around(a, t2, 2));
  v = await viewKeys();
  console.log('表の上の方', v.slice(0, 6));
  console.log('bar', await bar(page));
  const lastView = await page.evaluate(() => window.__mn1.grid().getViewRowIndex?.('new-1'));
  console.log('new-1 のビュー行', lastView, 'new-2', await page.evaluate(() => window.__mn1.grid().getViewRowIndex?.('new-2')));
  await page.screenshot({ path: '../shots/09-insert-sorted.png' });
  // 並べ替えの間の削除(見えている 1 行目)
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('Ctrl+Z 後の見えている行', (await viewKeys()).slice(0, 3), 'bar', await bar(page));
  await page.evaluate(() => window.__mn1.grid().scrollToTop());
  await page.waitForTimeout(300);
  v = await viewKeys();
  const d = v[0];
  await rightClick(page, d, 'memo');
  await clickMenu(page, '行を削除');
  a = await ids();
  console.log('削除した', d, 'まだある?', a.includes(d), '長さ', a.length);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  a = await ids();
  console.log('Ctrl+Z で同じ位置に戻る?', JSON.stringify(a) === JSON.stringify(ids0));
  // 並べ替えを外す(同じ向きをもう一度)
  await rightClick(page, (await viewKeys())[0], 'unitPrice');
  console.log('並べ替え中のメニュー', JSON.stringify(await menuItems(page)));
  await clickMenu(page, '降順で並び替え');
  await page.waitForTimeout(300);
  console.log('もう一度で外れる?', JSON.stringify(await page.evaluate(() => window.__mn1.grid().getState().sort)));
  // 「ばね」で絞り込む
  await page.evaluate(() => window.__mn1.grid().scrollToTop());
  await page.waitForTimeout(300);
  await rightClick(page, 'part-1', 'category');
  await clickMenu(page, '「ばね」で絞り込む');
  await page.waitForTimeout(400);
  console.log('filters', JSON.stringify(await page.evaluate(() => window.__mn1.grid().getState().filters)));
  console.log('bar', await bar(page));
  await page.screenshot({ path: '../shots/10-filter-by-value.png' });
  v = await viewKeys();
  console.log('絞り込み後の行', v.slice(0, 5));
  // 絞り込みの間に挿入(上に)
  await click(page, v[3], 'memo');
  await rightClick(page, v[1], 'name');
  await clickMenu(page, '上に行を挿入');
  await page.waitForTimeout(300);
  a = await ids();
  console.log('絞り込み中の挿入: rows の中', around(a, v[1], 2), '長さ', a.length);
  console.log('bar', await bar(page));
  const v2 = await viewKeys();
  console.log('表', v2.slice(0, 5));
  // 絞り込み中の削除: 見えている 3 行(範囲)
  await click(page, v2[0], 'name');
  await click(page, v2[2], 'name', { shift: true });
  await rightClick(page, v2[1], 'name');
  await clickMenu(page, '3 行を削除');
  a = await ids();
  console.log('絞り込み中の 3 行削除', v2.slice(0, 3), '残っている?', v2.slice(0, 3).map((k) => a.includes(k)), '長さ', a.length);
  // 隣の隠れた行が消えていないか
  console.log('part-1 の周り', around(a, 'part-2', 2));
  // 列フィルターの画面を開く(見出しの ⋮ / フィルターのボタン)
  const fbtn = page.locator('[aria-label="部品の在庫"] [role="columnheader"]').filter({ hasText: '区分' }).locator('button').first();
  console.log('見出しのボタン', await page.locator('[aria-label="部品の在庫"] [role="columnheader"]').filter({ hasText: '区分' }).locator('button').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-label'))));
  const hb = await page.locator('[aria-label="部品の在庫"] [role="columnheader"]').filter({ hasText: '区分' }).first().boundingBox();
  await page.mouse.move(hb.x + 20, hb.y + hb.height / 2);
  await page.waitForTimeout(200);
  const fb = await fbtn.boundingBox();
  // 絞り込みの印(漏斗)を押す
  const funnel = await page.locator('[aria-label="部品の在庫"] [role="columnheader"]').filter({ hasText: '区分' }).locator('.ssg-header-status').first().boundingBox();
  console.log('funnel', funnel, 'menu btn', fb);
  await page.mouse.click(fb.x + fb.width / 2, fb.y + fb.height / 2);
  await page.waitForTimeout(400);
  console.log('列メニュー', JSON.stringify(await require('./common.cjs').menuItems(page)));
  const fi = page.getByRole('menuitem').filter({ hasText: 'フィルター' }).first();
  await fi.click();
  await page.waitForTimeout(600);
  console.log('開いたもの', await page.evaluate(() => [...document.querySelectorAll('[role="dialog"], [role="menu"]')].map((e) => e.getAttribute('aria-label') + ':' + e.textContent.slice(0, 200))));
  await page.screenshot({ path: '../shots/11-filter-popover.png' });
  await page.keyboard.press('Escape');
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
