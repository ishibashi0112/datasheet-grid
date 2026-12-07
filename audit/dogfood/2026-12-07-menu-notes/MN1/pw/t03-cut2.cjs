const { open, menuItems, rightClick, click, clickMenu, logSince, logLen, bar } = require('./common.cjs');
const pick = (rows, ids, keys) => ids.map((id) => { const r = rows.find((x) => x.id === id); return r ? keys.map((k) => r[k]) : null; });
const diff = (a, b) => a.map((r, i) => (JSON.stringify(r) !== JSON.stringify(b[i]) ? r.id : null)).filter(Boolean);
(async () => {
  const { browser, page, consoleMsgs } = await open();
  const rows0 = await page.evaluate(() => window.__mn1.rows());
  const R = () => page.evaluate(() => window.__mn1.rows());
  // 範囲 B2:C3 を選んでメニューで切り取り
  await click(page, 'part-2', 'name');
  await click(page, 'part-3', 'category', { shift: true });
  await rightClick(page, 'part-3', 'name');
  await clickMenu(page, '切り取り');
  console.log('clip', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  // 範囲の外を右クリック → 貼り付け
  let n = await logLen(page);
  await rightClick(page, 'part-10', 'name');
  await page.screenshot({ path: '../shots/07-cut-then-menu.png' });
  await clickMenu(page, '貼り付け');
  await page.waitForTimeout(300);
  let r1 = await R();
  console.log('変わった行', diff(r1, rows0), JSON.stringify(pick(r1, ['part-2', 'part-3', 'part-10', 'part-11'], ['name', 'category'])));
  console.log('onRowsChange 回数', (await logSince(page, n)).length);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('Ctrl+Z 1 回で元と違う行', diff(await R(), rows0));
  await page.keyboard.press('Control+Shift+z');
  await page.waitForTimeout(300);
  console.log('やり直し後に変わった行', diff(await R(), rows0));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  // 外のアプリからコピーした文字を範囲の中へ貼る(範囲より小さい)
  await page.evaluate(() => navigator.clipboard.writeText('外部A\t外部B\n外部C\t外部D'));
  await click(page, 'part-5', 'name');
  await click(page, 'part-8', 'memo', { shift: true });
  await rightClick(page, 'part-7', 'unitPrice');
  await clickMenu(page, '貼り付け');
  await page.waitForTimeout(300);
  let r2 = await R();
  console.log('範囲の中へ貼り付け: 変わった行', diff(r2, rows0), JSON.stringify(pick(r2, ['part-5', 'part-6', 'part-7', 'part-8'], ['name', 'category', 'unitPrice', 'stock', 'arrivalDate', 'memo'])));
  console.log('bar', await bar(page));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  // 1 セルのコピーを範囲いっぱいに(範囲の中を右クリック)
  await page.evaluate(() => navigator.clipboard.writeText('棚 Z-9'));
  await click(page, 'part-2', 'memo');
  await click(page, 'part-4', 'memo', { shift: true });
  await rightClick(page, 'part-3', 'memo');
  await clickMenu(page, '貼り付け');
  await page.waitForTimeout(300);
  let r3 = await R();
  console.log('1 セルを範囲へ', diff(r3, rows0), JSON.stringify(pick(r3, ['part-2', 'part-3', 'part-4', 'part-5'], ['memo'])));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('最後に元と違う行', diff(await R(), rows0));
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
