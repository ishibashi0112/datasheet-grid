// 1.10.0 までの書き方の画面を、決まった手順で操作して観察を JSON に残す(上げる前と後で比べる)
const { chromium } = require('playwright');
const path = require('path');
const { ROOT, BASE, bodyCell, snapshot, takeLog, changes, dragFill, setupPage, writeJson } = require('./lib.cjs');

const TAG = process.env.TAG || 'run';
const SHOT_DIR = path.join(ROOT, 'shots');

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, deviceScaleFactor: 1 });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const consoleLog = [];
  setupPage(page, consoleLog);
  const out = { tag: TAG, steps: [] };
  const step = async (name, fn) => {
    const rec = { name };
    try {
      rec.result = await fn();
    } catch (e) {
      rec.error = String(e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e);
    }
    rec.log = await takeLog(page).catch(() => null);
    rec.console = consoleLog.splice(0);
    out.steps.push(rec);
  };
  const shot = (name) => page.screenshot({ path: path.join(SHOT_DIR, `${TAG}-${name}.png`) });
  const key = (k) => page.keyboard.press(k);
  const type = (t) => page.keyboard.type(t, { delay: 20 });
  // 日本語は keydown が出ない(insertText)ので、F2 で開いてから全部選んで打つ
  const typeJa = async (t) => {
    await page.keyboard.press('F2');
    await page.waitForTimeout(80);
    await page.keyboard.press('Control+a');
    await page.keyboard.type(t, { delay: 20 });
  };
  const settle = (ms = 250) => page.waitForTimeout(ms);
  const clipboard = () => page.evaluate(() => navigator.clipboard.readText());

  // ===== 作業台帳 =====
  await page.goto(`${BASE}/#orders`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(600);
  await step('orders:initial', async () => {
    await shot('orders-initial');
    return snapshot(page, { maxRows: 8 });
  });
  await step('orders:edit-title', async () => {
    await bodyCell(page, 1, 'title').click();
    await typeJa('配管の点検');
    await key('Enter');
    await settle();
    return { changes: await changes(page), cell: await bodyCell(page, 1, 'title').innerText() };
  });
  await step('orders:time-invalid', async () => {
    await bodyCell(page, 2, 'startTime').click();
    await type('25:00');
    await key('Enter');
    await settle();
    await bodyCell(page, 2, 'startTime').hover();
    await settle(600);
    await shot('orders-time-invalid');
    const tip = await page.locator('.ssg-tooltip, [role="tooltip"]').allInnerTexts();
    return { cls: await bodyCell(page, 2, 'startTime').getAttribute('class'), tip, invalid: await page.evaluate(() => window.__grid.getInvalidCells()) };
  });
  await step('orders:time-valid', async () => {
    await bodyCell(page, 3, 'startTime').click();
    await type('08:45');
    await key('Enter');
    await settle();
    return { text: await bodyCell(page, 3, 'startTime').innerText(), changes: await changes(page) };
  });
  await step('orders:date-typed', async () => {
    await bodyCell(page, 4, 'workDate').click();
    await type('2026/3/15');
    await key('Enter');
    await settle();
    return { text: await bodyCell(page, 4, 'workDate').innerText() };
  });
  await step('orders:date-native', async () => {
    await bodyCell(page, 6, 'workDate').dblclick();
    await settle();
    const input = page.locator('.ssg-cell-editor input').first();
    const info = { type: await input.getAttribute('type'), value: await input.inputValue() };
    await shot('orders-date-native');
    await key('Escape');
    return info;
  });
  await step('orders:tags', async () => {
    await bodyCell(page, 5, 'tags').click();
    await typeJa('緊急,屋外');
    await key('Enter');
    await settle();
    return { text: await bodyCell(page, 5, 'tags').innerText() };
  });
  await step('orders:custom-measure', async () => {
    await bodyCell(page, 1, 'record').click();
    await key('Enter');
    await settle();
    await page.keyboard.press('Control+a');
    await type('55.5');
    await shot('orders-custom-open');
    await key('Enter');
    await settle();
    return { text: await bodyCell(page, 1, 'record').innerText(), changes: await changes(page) };
  });
  await step('orders:custom-level', async () => {
    await bodyCell(page, 2, 'record').dblclick();
    await settle();
    await page.locator('.ssg-cell-editor select').selectOption('異常');
    await key('Enter');
    await settle();
    return { text: await bodyCell(page, 2, 'record').innerText() };
  });
  await step('orders:custom-none-readonly', async () => {
    await bodyCell(page, 5, 'record').click();
    await type('x');
    await settle();
    const editing = await page.locator('.ssg-cell-editor').count();
    await key('Escape');
    return { editing, ro: await bodyCell(page, 5, 'record').getAttribute('aria-readonly') };
  });
  await step('orders:copy', async () => {
    await bodyCell(page, 1, 'startTime').click();
    await page.keyboard.down('Shift');
    await bodyCell(page, 3, 'tags').click();
    await page.keyboard.up('Shift');
    await key('Control+c');
    await settle();
    return { clip: await clipboard() };
  });
  await step('orders:paste', async () => {
    await bodyCell(page, 10, 'startTime').click();
    await key('Control+v');
    await settle(400);
    return { rows: (await snapshot(page)).rows.filter((r) => ['10', '11', '12'].includes(r.id)).map((r) => [r.cells.startTime?.text, r.cells.tags?.text, r.cells.startTime?.cls]) };
  });
  await step('orders:paste-excel-time', async () => {
    await page.evaluate(() => navigator.clipboard.writeText('9:30:00\n9:30 AM\n930'));
    await bodyCell(page, 13, 'startTime').click();
    await key('Control+v');
    await settle(400);
    return { rows: (await snapshot(page)).rows.filter((r) => ['13', '14', '15'].includes(r.id)).map((r) => [r.cells.startTime?.text, r.cells.startTime?.cls]) };
  });
  await step('orders:fill-hours', async () => {
    await bodyCell(page, 1, 'hours').click();
    await dragFill(page, bodyCell(page, 4, 'hours'));
    await shot('orders-fill');
    return { rows: (await snapshot(page)).rows.filter((r) => ['1', '2', '3', '4'].includes(r.id)).map((r) => r.cells.hours?.text) };
  });
  await step('orders:fill-date', async () => {
    await bodyCell(page, 7, 'workDate').click();
    await type('2026-12-01');
    await key('Enter');
    await settle();
    await bodyCell(page, 7, 'workDate').click();
    await dragFill(page, bodyCell(page, 9, 'workDate'));
    return { rows: (await snapshot(page)).rows.filter((r) => ['7', '8', '9'].includes(r.id)).map((r) => r.cells.workDate?.text) };
  });
  await step('orders:undo-redo', async () => {
    await key('Control+z');
    await settle();
    const afterUndo = (await snapshot(page)).rows.filter((r) => ['7', '8', '9'].includes(r.id)).map((r) => r.cells.workDate?.text);
    await key('Control+y');
    await settle();
    const afterRedo = (await snapshot(page)).rows.filter((r) => ['7', '8', '9'].includes(r.id)).map((r) => r.cells.workDate?.text);
    return { afterUndo, afterRedo };
  });
  await step('orders:delete', async () => {
    await bodyCell(page, 6, 'workDate').click();
    await key('Delete');
    await settle();
    await bodyCell(page, 6, 'hours').click();
    await key('Delete');
    await settle();
    return { date: await bodyCell(page, 6, 'workDate').innerText(), hours: await bodyCell(page, 6, 'hours').innerText() };
  });
  await step('orders:changes-before-save', async () => {
    await shot('orders-unsaved');
    return { changes: await changes(page), snap: await snapshot(page, { maxRows: 18 }) };
  });
  await step('orders:find', async () => {
    await bodyCell(page, 1, 'title').click();
    await key('Control+f');
    await settle();
    await type('屋外');
    await settle(600);
    await shot('orders-find');
    const marks = await page.locator('mark.ssg-find-mark').count();
    const bar = await page.locator('.ssg-find-bar').innerText().catch(() => null);
    await key('Escape');
    await settle();
    return { marks, bar };
  });
  await step('orders:sort-start', async () => {
    await bodyCell(page, 1, 'startTime').click();
    await key('Alt+ArrowDown');
    await settle(400);
    const items = await page.locator('[role="menuitem"], [role="menuitemradio"]').allInnerTexts();
    await page.locator('[role="menuitemradio"], [role="menuitem"]').filter({ hasText: '昇順' }).first().click();
    await settle(400);
    await shot('orders-sorted');
    return { items, snap: (await snapshot(page, { maxRows: 6 })).rows.map((r) => [r.id, r.cells.startTime?.text]) };
  });
  await step('orders:global-filter', async () => {
    await page.locator('input[placeholder="グローバルフィルター"]').fill('');
    await page.locator('input[placeholder="グローバルフィルター"]').click();
    await type('屋外');
    await settle(800);
    const snap = await snapshot(page, { maxRows: 5 });
    await page.locator('input[placeholder="グローバルフィルター"]').fill('');
    await settle(600);
    return { bars: snap.bars, rows: snap.rows.map((r) => r.id) };
  });
  await step('orders:save-fail', async () => {
    await page.evaluate(() => {
      window.__grid.applyState({ sort: [] });
      window.__server.failNextSave = true;
    });
    await settle(300);
    await page.getByTestId('save').click();
    await settle(900);
    return { status: await page.getByTestId('status').innerText(), changes: (await changes(page))?.rowCount };
  });
  await step('orders:save-ok', async () => {
    await page.getByTestId('save').click();
    await settle(200);
    // 保存を待つ間に直す
    await bodyCell(page, 2, 'title').click();
    await typeJa('待つ間の編集');
    await key('Enter');
    await settle(900);
    await shot('orders-after-save');
    return { status: await page.getByTestId('status').innerText(), changes: await changes(page) };
  });
  await step('orders:csv', async () => {
    await page.getByTestId('csv').click();
    return null;
  });

  // ===== serverSide =====
  await page.goto(`${BASE}/#ssrm`);
  await page.waitForSelector('.ssg-body-row[data-row-key="1"]');
  await settle(800);
  await step('ssrm:initial', async () => {
    await shot('ssrm-initial');
    return snapshot(page, { maxRows: 6 });
  });
  await step('ssrm:edit', async () => {
    await bodyCell(page, 1, 'title').click();
    await typeJa('サーバーで直す');
    await key('Enter');
    await settle(100);
    await bodyCell(page, 2, 'startTime').click();
    await type('10:15');
    await key('Enter');
    await settle(100);
    await bodyCell(page, 3, 'workDate').click();
    await type('2026/12/24');
    await key('Enter');
    await settle(900);
    await shot('ssrm-saved');
    return snapshot(page, { maxRows: 4 });
  });
  await step('ssrm:custom', async () => {
    await bodyCell(page, 1, 'record').dblclick();
    await settle();
    const tag = await page.locator('.ssg-cell-editor input, .ssg-cell-editor select').first().evaluate((el) => el.tagName);
    await page.keyboard.press('Control+a');
    await type('12.5');
    await key('Enter');
    await settle(900);
    return { tag, text: await bodyCell(page, 1, 'record').innerText() };
  });
  await step('ssrm:paste', async () => {
    await page.evaluate(() => navigator.clipboard.writeText('緊急,屋外\t\n夜間\t'));
    await bodyCell(page, 4, 'tags').click();
    await key('Control+v');
    await settle(900);
    return snapshot(page, { maxRows: 7 });
  });
  await step('ssrm:fail', async () => {
    await page.evaluate(() => (window.__server.failNextSave = true));
    await bodyCell(page, 7, 'title').click();
    await typeJa('失敗する編集');
    await key('Enter');
    await settle(1000);
    await shot('ssrm-fail');
    const snap = await snapshot(page, { maxRows: 10 });
    return { title7: snap.rows.find((r) => r.id === '7')?.cells.title?.text, bars: snap.bars };
  });

  // ===== ツリー =====
  await page.goto(`${BASE}/#tree`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(600);
  await step('tree:open', async () => {
    await page.locator('.ssg-body-row[data-row-key="site-0-b0"] .ssg-tree-toggle').first().click();
    await settle(400);
    await shot('tree-open');
    return (await snapshot(page, { maxRows: 9 })).rows.map((r) => [r.id, r.cells.name?.text, r.cells.hours?.text, r.cells.hours?.cls]);
  });
  await step('tree:edit-leaf', async () => {
    await bodyCell(page, 'site-0-b0-e0', 'hours').click();
    await type('9');
    await key('Enter');
    await settle();
    await bodyCell(page, 'site-0-b0-e1', 'startTime').click();
    await type('7:00');
    await key('Enter');
    await settle();
    await bodyCell(page, 'site-0-b0-e2', 'tags').click();
    await typeJa('高所,夜間');
    await key('Enter');
    await settle();
    return { rows: (await snapshot(page, { maxRows: 9 })).rows.map((r) => [r.id, r.cells.hours?.text, r.cells.startTime?.text, r.cells.tags?.text, r.cells.startTime?.cls]), changes: await changes(page) };
  });
  await step('tree:fill', async () => {
    await bodyCell(page, 'site-0-b0-e0', 'inspectedOn').click();
    await dragFill(page, bodyCell(page, 'site-0-b0-e3', 'inspectedOn'));
    return (await snapshot(page, { maxRows: 9 })).rows.map((r) => [r.id, r.cells.inspectedOn?.text]);
  });
  await step('tree:aggregate-readonly', async () => {
    await bodyCell(page, 'site-0', 'hours').click();
    await type('5');
    await settle();
    const editing = await page.locator('.ssg-cell-editor').count();
    await key('Escape');
    return { editing, text: await bodyCell(page, 'site-0', 'hours').innerText() };
  });

  // ===== グループ =====
  await page.goto(`${BASE}/#group`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(600);
  await step('group:initial', async () => {
    await shot('group-initial');
    return snapshot(page, { maxRows: 8 });
  });
  await step('group:edit-leaf', async () => {
    const firstLeaf = await page.locator('.ssg-body-row[data-pane="center"]:not(.ssg-group-row)').evaluateAll((rows) => rows.map((r) => r.getAttribute('data-row-key')).filter((k) => k && !k.startsWith('__')).slice(0, 2));
    const k = firstLeaf[0];
    await bodyCell(page, k, 'startTime').click();
    await type('6:30');
    await key('Enter');
    await settle();
    await bodyCell(page, k, 'hours').click();
    await type('20');
    await key('Enter');
    await settle();
    await shot('group-edited');
    return { k, snap: await snapshot(page, { maxRows: 8 }) };
  });

  // ===== ラベル行 =====
  await page.goto(`${BASE}/#label`);
  await page.waitForSelector('.ssg-body-cell');
  await settle(600);
  await step('label:initial', async () => {
    await shot('label-initial');
    return snapshot(page, { maxRows: 10 });
  });
  await step('label:paste-across', async () => {
    await page.evaluate(() => navigator.clipboard.writeText('10:00\t緊急\n11:00\t屋外\n12:00\t夜間'));
    await bodyCell(page, 'step-0-4', 'startTime').click();
    await key('Control+v');
    await settle(400);
    return { rows: (await snapshot(page, { maxRows: 12 })).rows.map((r) => [r.id, r.cells.startTime?.text, r.cells.tags?.text, r.label]), changes: await changes(page) };
  });
  await step('label:find', async () => {
    await bodyCell(page, 'step-0-0', 'name').click();
    await key('Control+f');
    await settle();
    await type('緊急');
    await settle(600);
    const marks = await page.locator('mark.ssg-find-mark').count();
    await shot('label-find');
    await key('Escape');
    return { marks };
  });

  out.console = consoleLog;
  writeJson(`scenario-v1-${TAG}.json`, out);
  console.log('steps', out.steps.length, 'errors', out.steps.filter((s) => s.error).map((s) => `${s.name}: ${s.error}`));
  await browser.close();
})();
