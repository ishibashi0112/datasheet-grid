const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ dsf: 2, viewport: { width: 1200, height: 800 } });
  // ホバー: INV-2 の 4 行目の数量の上
  let c = await L.showCell(page, 'INV-2026-0002-4', 'qty');
  await page.mouse.move(c.x + 20, c.y + 10);
  await page.waitForTimeout(300);
  await page.screenshot({ path: __dirname + '/shots/15_hover.png', clip: { x: 0, y: 140, width: 1050, height: 420 } });
  // 範囲の選択(INV-2 の 品目〜金額, 3〜5 行目)の塗り
  c = await L.cellBox(page, 'INV-2026-0002-3', 'qty');
  await page.mouse.move(c.x - 250, c.y + 10);
  await page.mouse.down();
  const d = await L.cellBox(page, 'INV-2026-0002-4', 'unitPrice');
  await page.mouse.move(d.x + 20, d.y + 10, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  console.log('drag range', await L.state(page));
  await page.screenshot({ path: __dirname + '/shots/15_range.png', clip: { x: 0, y: 140, width: 1050, height: 420 } });
  // ダーク
  await page.getByLabel('ダーク').check();
  await page.waitForTimeout(400);
  await page.screenshot({ path: __dirname + '/shots/15_dark.png', clip: { x: 0, y: 100, width: 1050, height: 520 } });
  // 縦スクロールで結合の文字が留まる(INV-4: 8 行)
  await page.evaluate(() => { const g = window.__app.grid(); g.setScrollPosition({ top: g.getViewRowIndex('INV-2026-0004-1') * 36 + 36 * 4 + 12 }); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: __dirname + '/shots/15_dark_scrolled.png', clip: { x: 0, y: 100, width: 1050, height: 520 } });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
