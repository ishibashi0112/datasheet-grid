const { open } = require('./lib.cjs');
(async () => {
  const { browser, ctx, page, logs } = await open('/', { viewport: { width: 390, height: 844 }, touch: true, mobile: true, dsf: 2, wait: 1500 });
  const cdp = await ctx.newCDPSession(page);
  const swipe = async (x0, y0, x1, y1) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x0 + (x1 - x0) * i / 12, y: y0 + (y1 - y0) * i / 12 }] }); await page.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(500);
  };
  const team = await page.evaluate(() => { const r = document.querySelector('[data-row-key="p001"] [data-ssg-col-key="team"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  // 結合の上から縦にスワイプ(スクロールになるか)
  const before = await page.evaluate(() => window.__grid.getScrollPosition());
  await swipe(team.x, team.y + 100, team.x, team.y - 150);
  const after = await page.evaluate(() => window.__grid.getScrollPosition());
  console.log('swipe on merge scroll', JSON.stringify(before), '->', JSON.stringify(after), 'sel', JSON.stringify(await page.evaluate(() => window.__grid.getSelection())));
  await page.evaluate(() => window.__grid.setScrollPosition({ top: 0, left: 0 })); await page.waitForTimeout(300);
  // タップ 2 回 / ダブルタップで編集
  await page.touchscreen.tap(team.x, team.y); await page.waitForTimeout(400);
  await page.touchscreen.tap(team.x, team.y); await page.waitForTimeout(400);
  let ed = await page.evaluate(() => document.activeElement.tagName + ' ' + (document.activeElement.value ?? ''));
  console.log('tap twice ->', ed);
  if (!ed.startsWith('INPUT')) {
    await page.touchscreen.tap(team.x, team.y); await page.waitForTimeout(80); await page.touchscreen.tap(team.x, team.y); await page.waitForTimeout(400);
    ed = await page.evaluate(() => document.activeElement.tagName + ' ' + (document.activeElement.value ?? ''));
    console.log('double tap ->', ed);
  }
  const edBox = await page.evaluate(() => { const a = document.activeElement; const r = a.getBoundingClientRect(); return `${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}`; });
  console.log('editor box', edBox);
  await page.screenshot({ path: 'shots/24-mobile-edit.png' });
  console.log(logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR') && !l.includes('Fast Refresh')).join('\n'));
  await browser.close();
})();
