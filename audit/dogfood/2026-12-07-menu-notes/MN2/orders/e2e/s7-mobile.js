// Scenario 7: phone width (390px), touch: long-press, tap, note editor, viewport height shrink (soft keyboard)
const L = require('./lib');
const { launch, gotoGrid, cellBox, menuItems, SHOTS } = L;
const dlg = (page) => page.locator('[role="dialog"].ssg-note-editor');
const inView = (b, vw, vh) => b && b.x >= 0 && b.y >= 0 && b.x + b.width <= vw && b.y + b.height <= vh;
(async () => {
  const vw = 390, vh = 844;
  const { browser, page, logs, context } = await launch({ viewport: { width: vw, height: vh }, touch: true, mobile: true, dpr: 1,
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' });
  await gotoGrid(page, '/orders?fail=0');
  await page.screenshot({ path: `${SHOTS}/s7-initial.png` });
  const cdp = await context.newCDPSession(page);
  const longPress = async (x, y, ms = 900) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await page.waitForTimeout(ms);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  let fired = 0;
  await page.exposeFunction('__ctx', () => { fired++; });
  await page.evaluate(() => document.addEventListener('contextmenu', () => window.__ctx(), true));
  // 1) long press on a cell
  const b = await cellBox(page, 'o-3', 'customer');
  await longPress(b.x + 30, b.y + 15);
  await page.waitForTimeout(400);
  const menuBox = await page.locator('[role="menu"]').boundingBox().catch(() => null);
  console.log('1 long-press contextmenu events', fired, 'menu', JSON.stringify(menuBox), 'in view?', inView(menuBox, vw, vh));
  if (menuBox) {
    console.log('  items', JSON.stringify(await menuItems(page)));
    const ih = await page.$$eval('[role="menu"] [role="menuitem"]', (els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
    console.log('  item heights', JSON.stringify(ih));
    await page.screenshot({ path: `${SHOTS}/s7-longpress-menu.png` });
    // tap "Add note"
    const item = page.locator('[role="menu"] [role="menuitem"]', { hasText: 'Add note' });
    const ib = await item.boundingBox();
    if (ib) await page.touchscreen.tap(ib.x + 40, ib.y + ib.height / 2);
    await page.waitForTimeout(500);
  }
  let db = await dlg(page).boundingBox().catch(() => null);
  console.log('2 note editor after tapping Add note', JSON.stringify(db), 'in view?', inView(db, vw, vh), 'focus', await page.evaluate(() => document.activeElement?.tagName));
  await page.screenshot({ path: `${SHOTS}/s7-note.png` });
  if (db) {
    await page.keyboard.type('Called the customer');
    // 3) soft keyboard: shrink the viewport height
    await page.setViewportSize({ width: vw, height: 420 });
    await page.waitForTimeout(500);
    db = await dlg(page).boundingBox().catch(() => null);
    console.log('3 after height 420: editor', JSON.stringify(db), 'in view?', inView(db, vw, 420), 'open?', await dlg(page).count());
    await page.screenshot({ path: `${SHOTS}/s7-keyboard.png` });
    await page.setViewportSize({ width: vw, height: vh });
    await page.waitForTimeout(300);
    // tap the Save button
    const sb = await dlg(page).locator('button', { hasText: 'Save' }).boundingBox().catch(() => null);
    if (sb) await page.touchscreen.tap(sb.x + 10, sb.y + 10);
    await page.waitForTimeout(400);
    console.log('  saved?', JSON.stringify(await page.evaluate(() => window.__mn2.notesChanges.map((c) => c.change.note?.text))));
  }
  // 4) a cell low on the screen, open via the "Note…" toolbar button (openCellNote), then shrink height
  await page.evaluate(() => window.__mn2.handle().selectCell(11, 1));
  await page.waitForTimeout(300);
  const nb = await page.locator('[data-testid="open-note"]').boundingBox();
  await page.touchscreen.tap(nb.x + 10, nb.y + 10);
  await page.waitForTimeout(500);
  db = await dlg(page).boundingBox().catch(() => null);
  const cb = await cellBox(page, 'o-12', 'customer').catch(() => null);
  console.log('4 openCellNote via button: cell', JSON.stringify(cb), 'editor', JSON.stringify(db), 'in view?', inView(db, vw, vh));
  await page.screenshot({ path: `${SHOTS}/s7-note-low.png` });
  await page.setViewportSize({ width: vw, height: 500 });
  await page.waitForTimeout(500);
  db = await dlg(page).boundingBox().catch(() => null);
  console.log('4b after height 500: editor', JSON.stringify(db), 'in view?', inView(db, vw, 500), 'open?', await dlg(page).count());
  await page.screenshot({ path: `${SHOTS}/s7-note-low-keyboard.png` });
  // 5) tap outside -> saves (typed nothing: no change)
  await page.keyboard.type('x');
  await page.touchscreen.tap(200, 20);
  await page.waitForTimeout(400);
  console.log('5 after tap outside open?', await dlg(page).count(), JSON.stringify(await page.evaluate(() => window.__mn2.notesChanges.map((c) => c.change.note?.text))));
  console.log(logs.filter((l) => !/HMR|Fast Refresh|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
