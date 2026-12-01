const { open, shot, cellBox, cellText, clickCell, visibleOption } = require('./lib.cjs');
async function swipe(cdp, x, y0, y1, steps = 10) {
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
  for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y0 + ((y1 - y0) * i) / steps }] }); await new Promise(r => setTimeout(r, 16)); }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}
async function openByDoubleTap(page, key, col) {
  const b = await cellBox(page, key, col);
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(80);
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); await page.waitForTimeout(400);
}
(async () => {
  const mode = process.argv[2] || 'touch';
  const { browser, page, logs } = await open(mode === 'touch' ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : {});
  const cdp = await page.context().newCDPSession(page);
  await page.evaluate(() => {
    window.__ev = [];
    for (const t of ['pointerdown', 'pointerup', 'click', 'mousedown', 'touchstart', 'touchend', 'focusout']) document.addEventListener(t, (e) => { const o = e.target.closest?.('[role=option]'); window.__ev.push(`${t}${o ? ':opt' : ''}${e.pointerType ? '(' + e.pointerType + ')' : ''}${t === 'focusout' ? '→' + (e.relatedTarget?.className || 'null') : ''}`); }, true);
  });
  const tryCase = async (name, key, swipeFirst) => {
    await page.evaluate(() => { window.__ev = []; });
    if (mode === 'touch') await openByDoubleTap(page, key, 'equipmentId'); else { await clickCell(page, key, 'equipmentId', { dbl: true }); await page.waitForTimeout(300); }
    if (swipeFirst) {
      const sc = await page.locator('.ssg-select-editor-scroller').boundingBox();
      if (mode === 'touch') await swipe(cdp, sc.x + sc.width / 2, sc.y + sc.height - 20, sc.y + 40);
      else { await page.mouse.move(sc.x + 50, sc.y + 50); await page.mouse.wheel(0, 300); }
      await page.waitForTimeout(500);
    }
    const before = await cellText(page, key, 'equipmentId');
    const vo = await visibleOption(page, 2); const ot = vo.text;
    if (mode === 'touch') await page.touchscreen.tap(vo.x, vo.y);
    else await page.mouse.click(vo.x, vo.y);
    await page.waitForTimeout(400);
    console.log(name, '| before', before, '| tapped', ot, '| after', await cellText(page, key, 'equipmentId'), '| open', await page.evaluate(() => !!document.querySelector('.ssg-select-editor-popover')));
    console.log('   events', (await page.evaluate(() => window.__ev)).join(' '));
    if (await page.evaluate(() => !!document.querySelector('.ssg-select-editor-popover'))) await page.keyboard.press('Escape');
  };
  await tryCase('A 開いてすぐタップ', 'IN-00003', false);
  await tryCase('B スワイプしてからタップ', 'IN-00004', true);
  await tryCase('C もう一度 すぐタップ', 'IN-00005', false);
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
