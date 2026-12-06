const { open, pt, state, shot, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ dsf: 2, width: 1200, height: 700 });
  // 部署の結合を選んで、アクティブの枠と塗り
  await clickCell(page, 10, 'dept');
  await page.mouse.move(600, 650);
  await shot(page, 't11-dept-selected', { x: 0, y: 100, width: 700, height: 500 });
  // 縦に半分スクロールした状態で選んだまま
  await page.evaluate(() => window.__grid.scrollToRow(20, { align: 'start' }));
  await page.waitForTimeout(300);
  await page.mouse.wheel(0, 17); await page.waitForTimeout(300);
  await shot(page, 't11-dept-selected-scrolled', { x: 0, y: 100, width: 700, height: 500 });
  // ホバー: 結合の上にマウス
  const p = await pt(page, 30, 'role');
  await page.mouse.move(p.x, p.y); await page.waitForTimeout(200);
  await shot(page, 't11-hover', { x: 0, y: 100, width: 700, height: 500 });
  // ダーク
  await page.click('text=ダーク'); await page.waitForTimeout(500);
  await clickCell(page, 25, 'team');
  await shot(page, 't11-dark', { x: 0, y: 0, width: 1200, height: 700 });
  // 範囲: 氏名 22 から Shift+チーム 26
  await clickCell(page, 22, 'name');
  await clickCell(page, 26, 'team', ['Shift']);
  await shot(page, 't11-dark-range', { x: 0, y: 0, width: 1200, height: 700 });
  console.log('LOGS', logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
