const L = require('./lib');
(async () => {
  const vw = 390, vh = 844;
  const { browser, page, logs, context } = await L.launch({ viewport: { width: vw, height: vh }, touch: true, mobile: true,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' });
  await L.gotoGrid(page, '/orders?fail=0');
  let fired = 0;
  await page.exposeFunction('__ctx', () => { fired++; });
  await page.evaluate(() => document.addEventListener('contextmenu', () => window.__ctx(), true));
  const cdp = await context.newCDPSession(page);
  const b = await L.cellBox(page, 'o-3', 'customer');
  await cdp.send('Input.synthesizeTapGesture', { x: Math.round(b.x + 30), y: Math.round(b.y + 15), duration: 1200, tapCount: 1, gestureSourceType: 'touch' });
  await page.waitForTimeout(600);
  const mb = await page.locator('[role="menu"]').boundingBox().catch(() => null);
  console.log('contextmenu events', fired, 'menu', JSON.stringify(mb));
  if (mb) {
    console.log(JSON.stringify(await L.menuItems(page)));
    const ih = await page.$$eval('[role="menu"] [role="menuitem"]', (els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
    console.log('item heights', JSON.stringify(ih), 'pointer coarse?', await page.evaluate(() => matchMedia('(pointer: coarse)').matches));
    await page.screenshot({ path: `${L.SHOTS}/s7b-longpress-menu.png` });
    // scroll inside the menu if needed and tap Add note
    const item = page.locator('[role="menu"] [role="menuitem"]', { hasText: 'Add note' });
    await item.scrollIntoViewIfNeeded().catch(() => {});
    const ib = await item.boundingBox();
    console.log('Add note box', JSON.stringify(ib));
    if (ib) await page.touchscreen.tap(ib.x + 40, ib.y + ib.height / 2);
    await page.waitForTimeout(600);
    const db = await page.locator('[role="dialog"]').boundingBox().catch(() => null);
    console.log('editor', JSON.stringify(db), 'focus', await page.evaluate(() => document.activeElement?.tagName));
    await page.screenshot({ path: `${L.SHOTS}/s7b-note.png` });
  }
  console.log(logs.filter((l) => !/HMR|Fast Refresh|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
