// ガイドの流れの差分の表示 + 範囲の飾り(受注明細)その 2: 検索と置換・絞り込み・並べ替え・選べること・編集・取り消し・保存
const { chromium } = require('playwright');
const path = require('path');
const { sleep, attachLogs, cellBox, clickCell, dblCell, snapshot, cellText, takeLog, writeJson } = require('./lib.cjs');
const out = path.join(__dirname, '..', 'out', 'diff-guide2');
const H = 'orders';
const summary = (s) => ({ rows: s.changes.rowCount, cells: s.changes.cellCount, added: s.changes.addedCount, removed: s.changes.removedCount, bar: (s.bottomBar || '').split('\n').slice(0, 9).join(' '), top: (s.topBar || '').replace(/\n/g, ' ') });
const removedInDom = (page) => page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-row--removed')].map((r) => r.getAttribute('data-row-key')))]);
const centerOrder = (page, n = 10) =>
  page.evaluate((n) => [...document.querySelectorAll('[data-pane="center"].ssg-body-row')].map((r) => [r.getAttribute('data-row-key'), r.getBoundingClientRect().top, r.classList.contains('ssg-body-row--removed') ? 'R' : r.classList.contains('ssg-body-row--added') ? 'A' : '']).sort((a, b) => a[1] - b[1]).slice(0, n).map((x) => x[0] + (x[2] ? `(${x[2]})` : '')), n);

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, reducedMotion: 'reduce' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5676' });
  const page = await context.newPage();
  const logs = [];
  attachLogs(page, logs);
  const r = {};
  const step = async (name, fn) => {
    try {
      r[name] = await fn();
      console.log('step', name, 'console errors so far', logs.filter((l) => l.type === 'error').length);
    } catch (e) {
      r[name] = { error: String(e.message) };
      console.log('FAIL', name, e.message);
    }
  };
  await page.goto('http://localhost:5676/?view=orders&diff=1&deco=1');
  await page.waitForSelector('.ssg-body-row');
  await sleep(400);
  await page.click('[data-testid="import"]');
  await sleep(800);
  await takeLog(page);

  await step('h01-find-removed', async () => {
    // J-00006(削除の行)の品名はホッチキス
    await clickCell(page, 'J-00001', 'date', H);
    await page.keyboard.press('Control+f');
    await sleep(200);
    await page.keyboard.type('ホッチキス');
    await sleep(700);
    const count = await page.locator('.ssg-find-bar-count').innerText();
    const marksInRemoved = await page.evaluate(() => document.querySelectorAll('.ssg-body-row--removed .ssg-find-mark').length);
    const marksTotal = await page.evaluate(() => document.querySelectorAll('[data-pane="center"] .ssg-find-mark').length);
    await page.screenshot({ path: path.join(out, '01-find.png') });
    const visits = [];
    for (let i = 0; i < 3; i += 1) {
      await page.keyboard.press('Enter');
      await sleep(250);
      visits.push(await page.evaluate(() => window.__rd6.handles.orders.current.getActiveCell()));
    }
    const allHits = await page.evaluate(() => {
      const rows = window.__rd6.handles.ordersApp.rows;
      return rows.filter((x) => x.product.includes('ホッチキス')).length;
    });
    return { count, marksInRemoved, marksTotal, visits, allHitsInRows: allHits };
  });
  await step('h02-replace-all-with-removed', async () => {
    await page.keyboard.press('Escape');
    await sleep(150);
    await clickCell(page, 'J-00001', 'date', H);
    await page.keyboard.press('Control+h');
    await sleep(200);
    await page.keyboard.type('ホッチキス');
    await sleep(500);
    const inputs = page.locator('.ssg-find-bar input[type="text"], .ssg-find-bar input:not([type])');
    await inputs.nth(1).click();
    await page.keyboard.type('ステープラー');
    await page.getByRole('button', { name: 'すべて置換' }).click();
    await sleep(800);
    const bar = await page.locator('.ssg-find-bar').innerText();
    const j6 = await cellText(page, 'J-00006', 'product');
    const rowsHit = await page.evaluate(() => window.__rd6.handles.ordersApp.rows.filter((x) => x.product.includes('ステープラー')).length);
    const removedRow = await page.evaluate(() => window.__rd6.handles.orders.current.getChanges().removed.find((x) => x.rowKey === 'J-00006')?.row.product);
    await page.screenshot({ path: path.join(out, '02-replace.png') });
    await page.keyboard.press('Escape');
    await sleep(100);
    await page.keyboard.press('Control+z');
    await sleep(300);
    return { bar, j6, rowsHit, removedRow, afterUndo: await cellText(page, 'J-00008', 'product') };
  });
  await step('h03-global-filter', async () => {
    const input = page.locator('.ssg-bar--top input');
    await input.click();
    await page.keyboard.type('渡辺精工');
    await sleep(700);
    const order = await centerOrder(page, 30);
    const top = await page.locator('.ssg-bar--top').innerText();
    const bottom = await page.locator('.ssg-bar--bottom').innerText();
    await page.screenshot({ path: path.join(out, '03-filter.png') });
    await input.fill('');
    await sleep(500);
    return { order, top: top.replace(/\n/g, ' '), bottom: bottom.replace(/\n/g, ' ') };
  });
  await step('h04-sort-removed', async () => {
    await page.evaluate(() => window.__rd6.handles.orders.current.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] }));
    await sleep(500);
    await page.evaluate(() => window.__rd6.handles.orders.current.scrollToTop());
    await sleep(300);
    const order = await centerOrder(page, 14);
    const qtys = await page.evaluate(() => [...document.querySelectorAll('[data-pane="center"].ssg-body-row')].map((r) => [r.getBoundingClientRect().top, r.getAttribute('data-row-key'), r.querySelector('[data-ssg-col-key="qty"]')?.textContent]).sort((a, b) => a[0] - b[0]).slice(0, 14).map((x) => `${x[1]}=${x[2]}`));
    await page.screenshot({ path: path.join(out, '04-sort.png') });
    const decos = await page.evaluate(() => [...document.querySelectorAll('.ssg-range-decoration')].map((d) => d.getAttribute('data-ssg-range-decoration')));
    await page.evaluate(() => window.__rd6.handles.orders.current.applyState({ sort: [] }));
    await sleep(400);
    return { order, qtys, decos };
  });
  await step('h05-changed-only', async () => {
    await page.click('[data-testid="opt-changed"]');
    await sleep(600);
    const order = await centerOrder(page, 50);
    const s = summary(await snapshot(page, H));
    await page.screenshot({ path: path.join(out, '05-changed-only.png') });
    // 変更の行を打ち直して元へ戻すと外れる(J-00001 の数量 44 → 34)
    await clickCell(page, 'J-00024', 'qty', H);
    const before = await cellText(page, 'J-00024', 'qty');
    await page.keyboard.type('22');
    await page.keyboard.press('Enter');
    await sleep(400);
    const after = await centerOrder(page, 50);
    const active = await page.evaluate(() => window.__rd6.handles.orders.current.getActiveCell());
    await page.click('[data-testid="opt-changed"]');
    await sleep(400);
    return { orderCount: order.length, order, s, before, afterHasJ24: after.some((k) => k.startsWith('J-00024')), active };
  });
  await step('h06-show-original', async () => {
    await page.click('[data-testid="opt-original"]');
    await sleep(400);
    await page.evaluate(() => window.__rd6.handles.orders.current.scrollToTop());
    await sleep(300);
    const cells = await page.evaluate(() => [...document.querySelectorAll('.ssg-diff-original')].slice(0, 4).map((e) => ({ text: e.textContent, cell: e.closest('[data-ssg-col-key]')?.getAttribute('data-ssg-col-key'), full: e.closest('[data-ssg-col-key]')?.textContent })));
    await page.screenshot({ path: path.join(out, '06-original.png') });
    // 前の値つきのセルのコピー
    await clickCell(page, 'J-00001', 'product', H);
    await page.keyboard.press('Control+c');
    await sleep(200);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    await page.click('[data-testid="opt-original"]');
    await sleep(300);
    return { cells, clip };
  });
  await step('h07-tooltip', async () => {
    const b = await cellBox(page, 'J-00001', 'qty', H);
    await page.mouse.move(b.x, b.y);
    await sleep(900);
    const tip = await page.evaluate(() => [...document.querySelectorAll('[role="tooltip"], .ssg-tooltip')].map((t) => t.textContent));
    const desc = await page.evaluate(() => {
      for (const row of document.querySelectorAll('.ssg-body-row')) if (row.getAttribute('data-row-key') === 'J-00001') { const c = row.querySelector('[data-ssg-col-key="qty"]'); if (c) return c.getAttribute('aria-description'); }
      return null;
    });
    await clickCell(page, 'J-00001', 'qty', H);
    const descActive = await page.evaluate(() => document.querySelector('[aria-selected="true"][data-ssg-col-key="qty"]')?.getAttribute('aria-description') ?? document.activeElement?.getAttribute('aria-description'));
    await page.screenshot({ path: path.join(out, '07-tooltip.png') });
    return { tip, desc, descActive };
  });
  await step('h08-edit-back-to-baseline', async () => {
    await clickCell(page, 'J-00001', 'qty', H);
    await page.keyboard.type('34');
    await page.keyboard.press('Enter');
    await sleep(300);
    const s = await snapshot(page, H);
    return { unsaved: s.unsavedCells.filter((x) => x.startsWith('J-00001')), sum: summary(s) };
  });
  await step('h09-reject-and-canedit', async () => {
    await clickCell(page, 'J-00004', 'qty', H);
    await page.keyboard.type('0');
    await page.keyboard.press('Enter');
    await sleep(300);
    const t1 = await cellText(page, 'J-00004', 'qty');
    await page.keyboard.press('Escape');
    await sleep(100);
    await clickCell(page, 'J-00002', 'qty', H);
    await page.keyboard.type('77');
    await page.keyboard.press('Enter');
    await sleep(200);
    return { j4qty: t1, j2qty: await cellText(page, 'J-00002', 'qty'), sum: summary(await snapshot(page, H)) };
  });
  await step('h10-context-revert', async () => {
    const b = await cellBox(page, 'J-00018', 'product', H);
    await page.mouse.click(b.x, b.y, { button: 'right' });
    await sleep(300);
    const items = await page.locator('.ssg-menu-panel [role="menuitem"]').allInnerTexts();
    await page.getByRole('menuitem', { name: 'このセルの変更を取り消す' }).click();
    await sleep(300);
    const t = await cellText(page, 'J-00018', 'product');
    // 削除の行の右クリック
    const b2 = await cellBox(page, 'J-00006', 'product', H);
    await page.mouse.click(b2.x, b2.y, { button: 'right' });
    await sleep(300);
    const items2 = await page.locator('.ssg-menu-panel [role="menuitem"]').allInnerTexts();
    await page.keyboard.press('Escape');
    // 追加の行の右クリック
    const b3 = await cellBox(page, 'I-0009', 'product', H);
    await page.mouse.click(b3.x, b3.y, { button: 'right' });
    await sleep(300);
    const items3 = await page.locator('.ssg-menu-panel [role="menuitem"]').allInnerTexts();
    await page.keyboard.press('Escape');
    // 行番号の右クリック(変更の行)
    const rh = await page.evaluate(() => { const row = [...document.querySelectorAll('[data-pane="left"].ssg-body-row')].find((x) => x.getAttribute('data-row-key') === 'J-00001'); const r = row.querySelector('.ssg-row-header-cell').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.click(rh.x, rh.y, { button: 'right' });
    await sleep(300);
    const items4 = await page.locator('.ssg-menu-panel [role="menuitem"]').allInnerTexts();
    await page.keyboard.press('Escape');
    return { items, after: t, removedRowMenu: items2, addedRowMenu: items3, rowHeaderMenu: items4, sum: summary(await snapshot(page, H)) };
  });
  await step('h11-new-row-added', async () => {
    await page.click('[data-testid="next-cell"]');
    await sleep(300);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('F2');
    await page.keyboard.type('新規の品');
    await page.keyboard.press('Tab');
    await page.keyboard.type('4');
    await page.keyboard.press('Enter');
    await sleep(400);
    await page.keyboard.press('Escape');
    const s = await snapshot(page, H);
    await page.screenshot({ path: path.join(out, '08-newrow.png') });
    return { sum: summary(s), added: s.changes.added.map((a) => a.rowKey), addedDom: s.addedRows };
  });
  await step('h12-revert-partial', async () => {
    const before = summary(await snapshot(page, H));
    await page.evaluate(() => window.__rd6.handles.orders.current.revertChanges(['J-00006', 'I-0009', 'J-00018']));
    await sleep(400);
    const after = summary(await snapshot(page, H));
    const j6 = await page.evaluate(() => window.__rd6.handles.ordersApp.rows.findIndex((x) => x.id === 'J-00006'));
    const i9 = await page.evaluate(() => window.__rd6.handles.ordersApp.rows.findIndex((x) => x.id === 'I-0009'));
    const removedDom = await removedInDom(page);
    return { before, after, j6IndexInRows: j6, i9IndexInRows: i9, removedDom, log: await takeLog(page) };
  });
  await step('h13-revert-all-and-undo', async () => {
    const t0 = Date.now();
    await page.click('[data-testid="revert"]');
    await sleep(400);
    const after = summary(await snapshot(page, H));
    const rowsLen = await page.evaluate(() => window.__rd6.handles.ordersApp.rows.length);
    const same = await page.evaluate(() => JSON.stringify(window.__rd6.handles.ordersApp.rows) === JSON.stringify(window.__rd6.handles.ordersApp.baseline));
    await page.keyboard.press('Control+z');
    await sleep(400);
    const afterUndo = summary(await snapshot(page, H));
    return { after, rowsLen, sameAsBaseline: same, afterUndo, ms: Date.now() - t0 };
  });
  await step('h14-save-guide-flow', async () => {
    await page.click('[data-testid="save"]');
    await page.waitForFunction(() => document.querySelector('[data-testid="message"]')?.textContent?.includes('保存'), null, { timeout: 5000 });
    await sleep(500);
    const log = await takeLog(page);
    const payload = log.find((l) => l.kind === 'server:saveOrders')?.data;
    const s = await snapshot(page, H);
    await page.screenshot({ path: path.join(out, '09-saved.png') });
    return { insert: payload?.insert.map((x) => x.id), update: payload?.update.map((x) => `${x.id}:${x.columnKeys.join('+')}`), del: payload?.delete, after: summary(s), message: s.message, canUndo: s.canUndo };
  });
  await step('h15-undo-after-save', async () => {
    await clickCell(page, 'J-00002', 'date', H);
    await page.keyboard.press('Control+z');
    await sleep(400);
    const s = await snapshot(page, H);
    return { after: summary(s), unsaved: s.unsavedCells.slice(0, 5) };
  });
  r.console = logs;
  writeJson(path.join(out, 'results.json'), r);
  await browser.close();
})();