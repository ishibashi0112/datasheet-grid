// 1.12.0 までの書き方のアプリで、同じ操作を順に行い、結果を JSON とスクショに控える
// 使い方: node regress.cjs <ラベル> [http://localhost:5676]
const { chromium } = require('playwright');
const path = require('path');
const { sleep, attachLogs, cellBox, clickCell, dblCell, snapshot, cellText, takeLog, writeJson } = require('./lib.cjs');

const label = process.argv[2] || 'run';
const base = process.argv[3] || 'http://localhost:5676';
const outDir = path.join(__dirname, '..', 'out', label);

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1, reducedMotion: process.env.MOTION ? 'no-preference' : 'reduce' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
  const page = await context.newPage();
  const consoleLog = [];
  attachLogs(page, consoleLog);
  const results = {};
  const step = async (name, fn) => {
    try {
      results[name] = await fn();
    } catch (e) {
      results[name] = { error: String(e.message || e) };
      console.log('STEP FAIL', name, e.message);
    }
  };
  const shot = (name) => page.screenshot({ path: path.join(outDir, `${name}.png`), caret: 'hide' });

  // ---------- 受注明細 ----------
  await page.goto(`${base}/?view=orders`);
  await page.waitForSelector('.ssg-body-row');
  await sleep(500);
  await shot('orders-01-initial');
  const S = () => snapshot(page, 'orders');
  const H = 'orders';

  await step('o01-note-edit', async () => {
    await dblCell(page, 'J-00002', 'note', H);
    await page.keyboard.type('  確認済み  ');
    await page.keyboard.press('Enter');
    await sleep(200);
    return { snap: await S(), log: await takeLog(page), text: await cellText(page, 'J-00002', 'note') };
  });
  await step('o02-canEdit-false', async () => {
    await clickCell(page, 'J-00002', 'qty', H);
    await page.keyboard.type('99');
    await page.keyboard.press('Enter');
    await sleep(200);
    return { text: await cellText(page, 'J-00002', 'qty'), log: await takeLog(page), snap: await S() };
  });
  await step('o03-reject-zero', async () => {
    await clickCell(page, 'J-00004', 'qty', H);
    await page.keyboard.type('0');
    await page.keyboard.press('Enter');
    await sleep(300);
    const editorOpen = await page.evaluate(() => !!document.querySelector('.ssg-root input:focus'));
    await page.keyboard.press('Escape');
    await sleep(150);
    return { editorOpen, text: await cellText(page, 'J-00004', 'qty'), log: await takeLog(page) };
  });
  await step('o04-qty-5', async () => {
    await clickCell(page, 'J-00004', 'qty', H);
    await page.keyboard.type('5');
    await page.keyboard.press('Enter');
    await sleep(200);
    return { text: await cellText(page, 'J-00004', 'qty'), amount: await cellText(page, 'J-00004', 'amount'), log: await takeLog(page), snap: await S() };
  });
  await step('o05-fill-handle', async () => {
    await clickCell(page, 'J-00005', 'price', H);
    const handle = await page.locator('.ssg-fill-handle').first().boundingBox();
    const target = await cellBox(page, 'J-00008', 'price', H);
    await page.mouse.move(handle.x + handle.width / 2, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x, target.y - 5, { steps: 8 });
    await page.mouse.move(target.x, target.y, { steps: 2 });
    await sleep(100);
    await page.mouse.up();
    await sleep(250);
    const texts = [];
    for (const k of ['J-00005', 'J-00006', 'J-00007', 'J-00008']) texts.push(await cellText(page, k, 'price'));
    await shot('orders-02-fill');
    return { texts, log: await takeLog(page), snap: await S() };
  });
  await step('o06-undo-fill', async () => {
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+z');
    await sleep(200);
    const texts = [];
    for (const k of ['J-00005', 'J-00006', 'J-00007', 'J-00008']) texts.push(await cellText(page, k, 'price'));
    return { texts, log: await takeLog(page), snap: await S() };
  });
  await step('o07-ctrl-d', async () => {
    await clickCell(page, 'J-00010', 'customer', H);
    await clickCell(page, 'J-00012', 'customer', H, { modifiers: ['Shift'] });
    await page.keyboard.press('Control+d');
    await sleep(200);
    const texts = [];
    for (const k of ['J-00010', 'J-00011', 'J-00012']) texts.push(await cellText(page, k, 'customer'));
    return { texts, log: await takeLog(page), snap: await S() };
  });
  await step('o08-find-replace-all', async () => {
    await clickCell(page, 'J-00001', 'product', H);
    await page.keyboard.press('Control+h');
    await sleep(300);
    await page.keyboard.type('ボールペン');
    await sleep(500);
    const inputs = page.locator('.ssg-find-bar input[type="text"], .ssg-find-bar input:not([type])');
    const count = await inputs.count();
    await inputs.nth(1).click();
    await page.keyboard.type('ペン');
    await page.getByRole('button', { name: 'すべて置換' }).click();
    await sleep(800);
    const bar = await page.locator('.ssg-find-bar').innerText();
    await shot('orders-03-replace');
    await page.keyboard.press('Escape');
    await sleep(200);
    return { inputs: count, bar, j3: await cellText(page, 'J-00003', 'product'), log: await takeLog(page), snap: await S() };
  });
  await step('o09-rich-copy', async () => {
    await clickCell(page, 'J-00001', 'date', H);
    await clickCell(page, 'J-00001', 'date', H);
    await clickCell(page, 'J-00003', 'product', H, { modifiers: ['Shift'] });
    const sel = await page.evaluate(() => window.__rd6.handles.orders.current.getSelection());
    await page.keyboard.press('Control+c');
    await sleep(300);
    const clip = await page.evaluate(async () => {
      const items = await navigator.clipboard.read();
      const out = {};
      for (const it of items) for (const t of it.types) out[t] = await (await it.getType(t)).text();
      return out;
    });
    return { sel, clip, log: await takeLog(page) };
  });
  await step('o10-cut-paste', async () => {
    await page.keyboard.press('Escape');
    await clickCell(page, 'J-00001', 'note', H);
    await page.keyboard.press('Control+x');
    await sleep(200);
    await clickCell(page, 'J-00006', 'note', H);
    await page.keyboard.press('Control+v');
    await sleep(300);
    return { from: await cellText(page, 'J-00001', 'note'), to: await cellText(page, 'J-00006', 'note'), log: await takeLog(page), snap: await S() };
  });
  await step('o11-new-row', async () => {
    await page.click('[data-testid="next-cell"]');
    await sleep(300);
    const active = await page.evaluate(() => window.__rd6.handles.orders.current.getActiveCell());
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('F2');
    await page.keyboard.type('テスト品');
    await page.keyboard.press('Tab');
    await page.keyboard.type('3');
    await page.keyboard.press('Tab');
    await page.keyboard.type('1200');
    await page.keyboard.press('Enter');
    await sleep(300);
    await page.keyboard.press('Escape');
    await sleep(100);
    await shot('orders-04-newrow');
    return { active, log: await takeLog(page), snap: await S() };
  });
  await step('o12-delete-row-menu', async () => {
    const b = await cellBox(page, 'J-00007', 'product', H);
    await page.mouse.click(b.x, b.y, { button: 'right' });
    await sleep(300);
    const items = await page.locator('.ssg-menu-panel [role="menuitem"]').allInnerTexts();
    await page.getByRole('menuitem', { name: 'この行を削除' }).click();
    await sleep(300);
    return { items, log: await takeLog(page), snap: await S() };
  });
  await step('o13-revert-menu-items', async () => {
    const b = await cellBox(page, 'J-00002', 'note', H);
    await page.mouse.click(b.x, b.y, { button: 'right' });
    await sleep(300);
    const items = await page.locator('.ssg-menu-panel [role="menuitem"]').allInnerTexts();
    await shot('orders-05-menu');
    await page.keyboard.press('Escape');
    await sleep(150);
    return { items };
  });
  await step('o14-undo-redo', async () => {
    await clickCell(page, 'J-00001', 'date', H);
    await page.keyboard.press('Control+z');
    await sleep(150);
    const afterUndo1 = await S();
    await page.keyboard.press('Control+z');
    await sleep(150);
    const afterUndo2 = await S();
    await page.keyboard.press('Control+Shift+z');
    await sleep(150);
    await page.keyboard.press('Control+Shift+z');
    await sleep(150);
    return { afterUndo1, afterUndo2, afterRedo: await S(), log: await takeLog(page) };
  });
  await shot('orders-06-before-save');
  await step('o15-save', async () => {
    await page.click('[data-testid="save"]');
    await page.waitForFunction(() => document.querySelector('[data-testid="message"]')?.textContent?.includes('保存しました'), null, { timeout: 5000 });
    await sleep(200);
    return { snap: await S(), log: await takeLog(page), note: await cellText(page, 'J-00002', 'note') };
  });
  await step('o16-save-fail', async () => {
    await dblCell(page, 'J-00009', 'note', H);
    await page.keyboard.type('失敗テスト');
    await page.keyboard.press('Enter');
    await page.click('[data-testid="fail"]');
    await page.click('[data-testid="save"]');
    await page.waitForFunction(() => document.querySelector('[data-testid="message"]')?.textContent?.includes('失敗'), null, { timeout: 5000 });
    await page.click('[data-testid="fail"]');
    return { snap: await S(), log: await takeLog(page) };
  });
  await step('o17-save-while-editing', async () => {
    await page.click('[data-testid="save"]');
    await sleep(100);
    await dblCell(page, 'J-00011', 'note', H);
    await page.keyboard.type('待つ間');
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('[data-testid="message"]')?.textContent?.includes('保存しました'), null, { timeout: 5000 });
    await sleep(200);
    return { snap: await S(), log: await takeLog(page) };
  });
  await step('o18-sort', async () => {
    const header = page.locator('[role="columnheader"][data-ssg-col-key="qty"]').first();
    await header.hover();
    await sleep(150);
    await header.locator('button[aria-haspopup="menu"]').click();
    await sleep(300);
    const menuItems = await page.locator('.ssg-menu-panel [role^="menuitem"]').allInnerTexts();
    await page.locator('.ssg-menu-panel [role^="menuitem"]', { hasText: '昇順' }).first().click();
    await sleep(400);
    const firstKeys = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-pane="center"].ssg-body-row')].map((r) => [r.getAttribute('data-row-key'), r.getBoundingClientRect().top]).sort((a, b) => a[1] - b[1]).slice(0, 6).map((x) => x[0]))]);
    await shot('orders-07-sorted');
    const snap = await S();
    await page.evaluate(() => window.__rd6.handles.orders.current.applyState({ sort: [] }));
    await sleep(300);
    return { menuItems, firstKeys, snap };
  });
  await step('o19-revert-all', async () => {
    await page.click('[data-testid="revert"]');
    await sleep(300);
    return { snap: await S(), log: await takeLog(page), note11: await cellText(page, 'J-00011', 'note') };
  });
  await shot('orders-08-final');

  // ---------- 価格表 ----------
  await page.goto(`${base}/?view=prices`);
  await page.waitForSelector('.ssg-body-row');
  await sleep(400);
  await step('p01-edit-save', async () => {
    await clickCell(page, 'P-0003', 'price', 'prices');
    await page.keyboard.type('1234');
    await page.keyboard.press('Enter');
    await sleep(200);
    const before = await snapshot(page, 'prices');
    await shot('prices-01-edited');
    await page.click('[data-testid="save"]');
    await page.waitForFunction(() => document.querySelector('[data-testid="message"]')?.textContent === '保存しました', null, { timeout: 5000 });
    await sleep(150);
    return { before, after: await snapshot(page, 'prices'), log: await takeLog(page) };
  });
  await step('p02-mark-all', async () => {
    await clickCell(page, 'P-0005', 'stock', 'prices');
    await page.keyboard.type('7');
    await page.keyboard.press('Enter');
    await sleep(150);
    await page.click('[data-testid="save-all"]');
    await sleep(200);
    return { after: await snapshot(page, 'prices'), log: await takeLog(page) };
  });

  // ---------- サーバーサイド ----------
  await page.goto(`${base}/?view=ssrm`);
  await page.waitForSelector('.ssg-body-row[data-row-key="1"]');
  await sleep(600);
  await step('s01-edit', async () => {
    await clickCell(page, 3, 'sales', 'ssrm');
    await page.keyboard.type('777');
    await page.keyboard.press('Enter');
    await sleep(700);
    await shot('ssrm-01-edited');
    return { text: await cellText(page, 3, 'sales'), log: await takeLog(page), snap: await snapshot(page, 'ssrm') };
  });

  // ---------- 部署予算(ツリー) ----------
  await page.goto(`${base}/?view=tree`);
  await page.waitForSelector('.ssg-body-row');
  await sleep(400);
  await step('t01-edit-leaf', async () => {
    await clickCell(page, 'sales-1-1', 'budget', 'tree');
    await page.keyboard.type('4000');
    await page.keyboard.press('Enter');
    await sleep(200);
    await shot('tree-01-edited');
    return {
      parent: await cellText(page, 'sales-1', 'budget'),
      hq: await cellText(page, 'hq', 'budget'),
      snap: await snapshot(page, 'tree'),
    };
  });
  await step('t02-collapse', async () => {
    await page.evaluate(() => window.__rd6.handles.tree.current.setTreeRowOpen('sales-1', false));
    await sleep(300);
    const headerCls = await page.evaluate(() => document.querySelector('.ssg-body-row[data-row-key="sales-1"] .ssg-row-header-cell')?.className);
    await shot('tree-02-collapsed');
    return { headerCls, snap: await snapshot(page, 'tree') };
  });

  // ---------- 地域別売上(グループ) ----------
  await page.goto(`${base}/?view=group`);
  await page.waitForSelector('.ssg-body-row');
  await sleep(400);
  await step('g01-edit', async () => {
    await clickCell(page, 1, 'amount', 'group');
    await page.keyboard.type('999');
    await page.keyboard.press('Enter');
    await sleep(200);
    await shot('group-01-edited');
    return { snap: await snapshot(page, 'group'), total: await page.locator('.ssg-root').innerText().then((t) => t.slice(-300)) };
  });

  // ---------- 見積明細(ラベル行) ----------
  await page.goto(`${base}/?view=labels`);
  await page.waitForSelector('.ssg-body-row');
  await sleep(400);
  await step('l01-edit', async () => {
    await clickCell(page, 'q1', 'qty', 'labels');
    await page.keyboard.type('6');
    await page.keyboard.press('Enter');
    await sleep(200);
    await shot('labels-01-edited');
    return { snap: await snapshot(page, 'labels'), amount: await cellText(page, 'q1', 'amount') };
  });

  results.console = consoleLog;
  writeJson(path.join(outDir, 'results.json'), results);
  await browser.close();
  console.log('done', label, 'console entries:', consoleLog.length);
})();