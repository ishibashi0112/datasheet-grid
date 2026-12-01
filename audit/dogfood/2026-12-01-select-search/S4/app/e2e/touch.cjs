const { open, shot, cellBox, cellText } = require('./lib.cjs');
async function tap(page, x, y) { await page.touchscreen.tap(x, y); }
async function swipe(cdp, x, y0, y1, steps = 10) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
  for (let i = 1; i <= steps; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + ((y1 - y0) * i) / steps }] });
    await new Promise(r => setTimeout(r, 16));
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
(async () => {
  const { browser, page, logs } = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const cdp = await page.context().newCDPSession(page);
  console.log('media', await page.evaluate(() => ({ coarse: matchMedia('(pointer: coarse)').matches, anyFine: matchMedia('(any-pointer: fine)').matches, hoverNone: matchMedia('(hover: none)').matches, iw: innerWidth })));
  await shot(page, '10-touch-initial');
  // 設備のセルが見えるか
  let b = await cellBox(page, 'IN-00003', 'equipmentId');
  console.log('eq cell box', b);
  await tap(page, b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(80);
  await tap(page, b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const opts = [...document.querySelectorAll('[role=option]')];
    const pop = document.querySelector('.ssg-select-editor-popover');
    const pr = pop?.getBoundingClientRect();
    return { open: !!pop, act: document.activeElement?.getAttribute('role'), inputFont: getComputedStyle(document.activeElement).fontSize,
      pop: pr && { l: pr.left, r: pr.right, t: pr.top, b: pr.bottom, w: pr.width }, n: opts.length,
      heights: opts.slice(0, 3).map(o => o.getBoundingClientRect().height), tops: opts.slice(0, 4).map(o => o.style.top), scrollerH: document.querySelector('.ssg-select-editor-scroller')?.style.height,
      rowsH: document.querySelector('.ssg-select-editor-rows')?.style.height };
  });
  console.log('double tap open', info);
  await shot(page, '10b-touch-open');
  // 一覧をスワイプでスクロール
  const sc = await page.locator('.ssg-select-editor-scroller').boundingBox();
  const st0 = await page.evaluate(() => document.querySelector('.ssg-select-editor-scroller').scrollTop);
  await swipe(cdp, sc.x + sc.width / 2, sc.y + sc.height - 20, sc.y + 20);
  await page.waitForTimeout(600);
  const st1 = await page.evaluate(() => ({ st: document.querySelector('.ssg-select-editor-scroller')?.scrollTop, open: !!document.querySelector('.ssg-select-editor-popover'), act: document.activeElement?.getAttribute('role') }));
  console.log('swipe list', st0, '→', st1);
  await shot(page, '10c-touch-swiped');
  // 候補をタップ
  const opt = page.locator('[role=option]').nth(3);
  const ot = await opt.textContent(); const ob = await opt.boundingBox();
  await tap(page, ob.x + ob.width / 2, ob.y + ob.height / 2);
  await page.waitForTimeout(400);
  console.log('tapped option', ot, '→ cell', await cellText(page, 'IN-00003', 'equipmentId'), 'open?', await page.evaluate(() => !!document.querySelector('.ssg-select-editor-popover')));
  // 打って絞る(ソフトキーボードの代わりに insertText)
  b = await cellBox(page, 'IN-00004', 'equipmentId');
  await tap(page, b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(80);
  await tap(page, b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(300);
  await page.keyboard.press('Control+a').catch(() => {});
  await cdp.send('Input.imeSetComposition', { text: 'れいきゃく', selectionStart: 5, selectionEnd: 5 });
  await cdp.send('Input.insertText', { text: '冷却' });
  await page.waitForTimeout(300);
  console.log('typed on touch', await page.evaluate(() => [...document.querySelectorAll('[role=option]')].slice(0, 3).map(o => o.textContent)));
  await shot(page, '10d-touch-typed');
  await page.keyboard.press('Escape');
  // 部品(失敗 → 再試行ボタンの大きさ)
  await page.evaluate(() => { window.__serverSettings.fail = true; });
  await page.mouse.wheel(0, 0);
  // 横にスクロールして交換部品の列を見せる(スワイプ)
  const g = await page.locator('main [role=grid]').boundingBox();
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: g.x + g.width - 30, y: g.y + 200 }] });
  for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: g.x + g.width - 30 - i * 30, y: g.y + 200 }] }); await page.waitForTimeout(16); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(500);
  for (let tries = 0; tries < 6; tries++) {
    b = await cellBox(page, 'IN-00005', 'partId');
    if (b && b.x + b.width < 390) break;
    await page.evaluate(() => { const s = document.querySelector('main .ssg-body-scroll, main [data-ssg-scroll]'); });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y: g.y + 200 }] });
    for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 300 - i * 20, y: g.y + 200 }] }); await page.waitForTimeout(16); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(400);
  }
  console.log('part cell box', b);
  await tap(page, b.x + Math.min(b.width / 2, 40), b.y + b.height / 2); await page.waitForTimeout(80);
  await tap(page, b.x + Math.min(b.width / 2, 40), b.y + b.height / 2); await page.waitForTimeout(1000);
  const retry = page.locator('.ssg-select-editor-retry');
  console.log('retry', await retry.count(), await retry.boundingBox(), await page.evaluate(() => { const p = document.querySelector('.ssg-select-editor-popover'); if (!p) return null; const r = p.getBoundingClientRect(); return { l: r.left, r: r.right, w: r.width, h: getComputedStyle(document.querySelector('.ssg-select-editor-empty')).height }; }));
  await shot(page, '10e-touch-failed');
  if (await retry.count()) {
    await page.evaluate(() => { window.__serverSettings.fail = false; });
    const rb = await retry.boundingBox();
    await tap(page, rb.x + rb.width / 2, rb.y + rb.height / 2);
    await page.waitForTimeout(900);
    console.log('after tap retry', await page.evaluate(() => ({ n: document.querySelectorAll('[role=option]').length, act: document.activeElement?.getAttribute('role') })));
    await shot(page, '10f-touch-retried');
  }
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
