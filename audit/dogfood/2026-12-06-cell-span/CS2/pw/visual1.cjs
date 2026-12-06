const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/', { dsf: 2 });
  // ホバー(行 5 の中央)
  await page.mouse.move(530, 324); await page.waitForTimeout(200);
  await page.screenshot({ path: 'shots/40-hover-light.png', clip: { x: 0, y: 120, width: 1200, height: 420 } });
  // 範囲の選択: r3 Wed から r8 Fri へドラッグ(結合を含む)
  await page.mouse.move(530, 252); await page.mouse.down(); await page.mouse.move(700, 380, { steps: 8 }); await page.mouse.move(740, 432, { steps: 5 }); await page.mouse.up();
  await page.waitForTimeout(200);
  console.log('range', JSON.stringify(await page.evaluate(() => window.__grid.getSelection())));
  await page.mouse.move(1300, 700);
  await page.screenshot({ path: 'shots/41-range-light.png', clip: { x: 0, y: 120, width: 1200, height: 420 } });
  await page.click('[data-testid=theme]'); await page.waitForTimeout(500);
  await page.screenshot({ path: 'shots/42-range-dark.png', clip: { x: 0, y: 120, width: 1200, height: 420 } });
  await page.mouse.click(100, 300); await page.waitForTimeout(200);
  await page.mouse.move(530, 324); await page.waitForTimeout(200);
  await page.screenshot({ path: 'shots/43-team-dark.png', clip: { x: 0, y: 120, width: 1200, height: 420 } });
  // 縦スクロールして Platform の結合の文字が留まるか(ダーク)
  await page.mouse.move(600, 500); await page.mouse.wheel(0, 700); await page.waitForTimeout(400);
  await page.screenshot({ path: 'shots/44-scrolled-dark.png' });
  console.log(logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR') && !l.includes('Fast Refresh')).join('\n'));
  await browser.close();
})();
