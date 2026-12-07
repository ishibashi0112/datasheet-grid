// ページ全体のスクロール・ダーク・狭い画面・読み込み中・クリップボードを読めないとき
const L = require('./lib.cjs');
const { chromium } = require('playwright');
(async () => {
  const out = (k, v) => console.log(k, JSON.stringify(v));
  {
    const { browser, page, logs } = await L.setup('?layout=page');
    await L.rightClickCell(page, 'H-000005', 'content');
    await L.chooseMenu(page, 'メモを追加');
    await page.keyboard.type('ページを流しても');
    const before = await L.noteDialog(page);
    const cb = await L.cellBox(page, 'H-000005', 'content', { check: false });
    await page.mouse.move(700, 700);
    await page.mouse.wheel(0, 200); // ページの下のほう(表の外)で流す
    await page.waitForTimeout(500);
    out('page scrollY', await page.evaluate(() => scrollY));
    const after = await L.noteDialog(page);
    const cb2 = await L.cellBox(page, 'H-000005', 'content', { check: false });
    out('page dialog before/after', { before: before?.rect, after: after?.rect, cellBefore: cb.y, cellAfter: cb2.y, value: after?.value });
    await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s6-pagescroll.png' });
    // ページのスクロールで表の外へ出たとき
    await page.evaluate(() => window.scrollTo(0, 900));
    await page.waitForTimeout(400);
    out('page dialog when cell scrolled away', await L.noteDialog(page));
    await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s6-pagescroll2.png' });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    out('page dialog back', await L.noteDialog(page));
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(200);
    out('page changes', (await L.logOf(page, 'notesChange')).map((e) => [e.detail.change.type, e.detail.change.rowKey, e.detail.change.note?.text]));
    // メニューを開いたままページを流す
    await L.rightClickCell(page, 'H-000006', 'content');
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(300);
    out('menu after page scroll', (await L.menuItems(page)) !== null);
    console.log('LOGS', logs.filter((l) => !l.includes('EFFECT_WRITES')).join('\n'));
    await browser.close();
  }
  {
    // ダーク
    const { browser, page } = await L.setup('', { dsf: 1 });
    await page.getByRole('button', { name: 'ダーク' }).click();
    await page.waitForTimeout(300);
    await L.clickCell(page, 'H-000003', 'staff');
    await L.clickCell(page, 'H-000005', 'category', { modifiers: ['Shift'] });
    await L.rightClickCell(page, 'H-000004', 'staff');
    await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s6-dark-menu.png' });
    await L.chooseMenu(page, 'メモを追加');
    await page.keyboard.type('ダークのメモ');
    await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s6-dark-note.png' });
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(200);
    const b = await L.cellBox(page, 'H-000004', 'staff');
    await page.mouse.move(b.x + 40, b.y + 18, { steps: 3 });
    await page.waitForTimeout(1100);
    await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s6-dark-tooltip.png', clip: { x: 150, y: 150, width: 600, height: 300 } });
    await browser.close();
  }
  {
    // 狭い画面(390x700)
    const { browser, page } = await L.setup('', { viewport: { width: 390, height: 700 } });
    await L.rightClickCell(page, 'H-000003', 'staff');
    out('narrow menu rect', await page.evaluate(() => { const r = document.querySelector('.ssg-menu-panel').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
    await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s6-narrow-menu.png' });
    await L.chooseMenu(page, 'メモを追加');
    out('narrow note', await L.noteDialog(page));
    await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s6-narrow-note.png' });
    await browser.close();
  }
  {
    // クリップボードを読めない(権限なし)
    const browser = await chromium.launch();
    const context = await browser.newContext({ viewport: { width: 1400, height: 800 } });
    const page = await context.newPage();
    const logs = [];
    page.on('console', (m) => logs.push(m.text()));
    page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message));
    await page.goto('http://localhost:5785/');
    await page.waitForFunction(() => window.__mn5?.log.some((e) => e.kind === 'loaded'));
    await page.waitForTimeout(400);
    await L.rightClickCell(page, 'H-000005', 'staff');
    out('noperm menu', await L.menuItems(page));
    await L.chooseMenu(page, '貼り付け');
    await page.waitForTimeout(800);
    out('noperm after paste', { menu: await L.menuItems(page), rowsChange: (await L.logOf(page, 'rowsChange')).length, hint: await page.evaluate(() => [...document.querySelectorAll('[role="status"],[role="alert"],.ssg-toast,[class*="hint"]')].map((e) => e.className + ':' + e.textContent).filter((t) => t.length < 200)) });
    await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s6-noperm-paste.png' });
    // 貼り付けを拒否するブラウザ(readText が例外)
    await page.evaluate(() => { navigator.clipboard.readText = () => Promise.reject(new DOMException('denied', 'NotAllowedError')); });
    await L.rightClickCell(page, 'H-000006', 'staff');
    await L.chooseMenu(page, '貼り付け');
    await page.waitForTimeout(500);
    out('denied after paste', await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.children.length === 0 && /Ctrl\+V|貼り付け/.test(e.textContent || '') && !e.closest('.ssg-menu-panel')).map((e) => e.className + ':' + e.textContent)));
    await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s6-denied-paste.png' });
    // readText が無い環境
    await page.evaluate(() => { Object.defineProperty(navigator.clipboard, 'readText', { value: undefined, configurable: true }); });
    await L.rightClickCell(page, 'H-000007', 'staff');
    out('no readText menu', await L.menuItems(page));
    console.log('LOGS', logs.filter((l) => !l.includes('EFFECT_WRITES') && !l.startsWith('[vite]')).join('\n'));
    await browser.close();
  }
})();
