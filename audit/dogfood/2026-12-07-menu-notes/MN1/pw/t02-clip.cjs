const { open, menuItems, rightClick, click, clickMenu, logSince, logLen, bar } = require('./common.cjs');
const pick = (rows, ids, keys) => ids.map((id) => { const r = rows.find((x) => x.id === id); return r ? keys.map((k) => r[k]) : null; });
(async () => {
  const { browser, page, consoleMsgs } = await open();
  const rows0 = await page.evaluate(() => window.__mn1.rows());
  // 1. B4:C6 を選んで範囲の中を右クリック → コピー
  await click(page, 'part-4', 'name');
  await click(page, 'part-6', 'category', { shift: true });
  await rightClick(page, 'part-5', 'name');
  await clickMenu(page, 'コピー');
  const clip1 = await page.evaluate(() => navigator.clipboard.readText());
  console.log('コピー:', JSON.stringify(clip1));
  console.log('期待 :', JSON.stringify(pick(rows0, ['part-4', 'part-5', 'part-6'], ['name', 'category']).map((r) => r.join('\t')).join('\n')));
  console.log('bar after copy', await bar(page));
  // 2. 範囲の外 part-20 の品名を右クリック → 貼り付け
  let n = await logLen(page);
  await rightClick(page, 'part-11', 'name');
  console.log('外の menu', JSON.stringify(await menuItems(page)));
  await clickMenu(page, '貼り付け');
  await page.waitForTimeout(300);
  let rows1 = await page.evaluate(() => window.__mn1.rows());
  console.log('貼り付け後 part-11..13:', JSON.stringify(pick(rows1, ['part-11', 'part-12', 'part-13'], ['name', 'category'])));
  console.log('元 part-11..13       :', JSON.stringify(pick(rows0, ['part-11', 'part-12', 'part-13'], ['name', 'category'])));
  console.log('log', JSON.stringify((await logSince(page, n)).map((e) => ({ kind: e.kind, length: e.length }))));
  console.log('bar after paste', await bar(page));
  // 差分の行を数える
  const diff = (a, b) => a.map((r, i) => (JSON.stringify(r) !== JSON.stringify(b[i]) ? r.id : null)).filter(Boolean);
  console.log('変わった行', diff(rows1, rows0));
  // 3. Ctrl+Z
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  let rows2 = await page.evaluate(() => window.__mn1.rows());
  console.log('Ctrl+Z 後に元と違う行', diff(rows2, rows0));
  // 4. 切り取り(キー)→ 別の場所でメニューの貼り付け
  await click(page, 'part-7', 'memo');
  await click(page, 'part-8', 'memo', { shift: true });
  await page.keyboard.press('Control+x');
  await page.waitForTimeout(200);
  const clip2 = await page.evaluate(() => navigator.clipboard.readText());
  console.log('切り取り clip', JSON.stringify(clip2), '元', JSON.stringify(pick(rows0, ['part-7', 'part-8'], ['memo'])));
  await page.screenshot({ path: '../shots/06-cut-marquee.png' });
  n = await logLen(page);
  await rightClick(page, 'part-12', 'memo');
  await clickMenu(page, '貼り付け');
  await page.waitForTimeout(300);
  let rows3 = await page.evaluate(() => window.__mn1.rows());
  console.log('切り取り→貼り付け後に変わった行', diff(rows3, rows0), JSON.stringify(pick(rows3, ['part-7', 'part-8', 'part-12', 'part-13'], ['memo'])));
  console.log('log', JSON.stringify((await logSince(page, n)).map((e) => ({ kind: e.kind, length: e.length }))));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  let rows4 = await page.evaluate(() => window.__mn1.rows());
  console.log('Ctrl+Z 後に元と違う行', diff(rows4, rows0));
  // 5. 切り取り(メニュー)→ Ctrl+V
  await click(page, 'part-2', 'memo');
  await rightClick(page, 'part-2', 'memo');
  await clickMenu(page, '切り取り');
  const clip3 = await page.evaluate(() => navigator.clipboard.readText());
  console.log('メニュー切り取り clip', JSON.stringify(clip3));
  await click(page, 'part-14', 'memo');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(300);
  let rows5 = await page.evaluate(() => window.__mn1.rows());
  console.log('メニュー切り取り→Ctrl+V 後に変わった行', diff(rows5, rows0), JSON.stringify(pick(rows5, ['part-2', 'part-14'], ['memo'])));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('Ctrl+Z 後に元と違う行', diff(await page.evaluate(() => window.__mn1.rows()), rows0));
  // 6. 内容を消す(範囲の中)
  await click(page, 'part-3', 'unitPrice');
  await click(page, 'part-4', 'stock', { shift: true });
  await rightClick(page, 'part-4', 'unitPrice');
  await clickMenu(page, '内容を消す');
  let rows6 = await page.evaluate(() => window.__mn1.rows());
  console.log('内容を消す後に変わった行', diff(rows6, rows0), JSON.stringify(pick(rows6, ['part-3', 'part-4'], ['unitPrice', 'stock'])));
  // 範囲の外を右クリックして内容を消す
  await rightClick(page, 'part-9', 'memo');
  await clickMenu(page, '内容を消す');
  let rows7 = await page.evaluate(() => window.__mn1.rows());
  console.log('外の内容を消す後に変わった行', diff(rows7, rows0), JSON.stringify(pick(rows7, ['part-9'], ['memo'])), '元', JSON.stringify(pick(rows0, ['part-9'], ['memo'])));
  console.log('bar', await bar(page));
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('Ctrl+Z x2 後に元と違う行', diff(await page.evaluate(() => window.__mn1.rows()), rows0));
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
