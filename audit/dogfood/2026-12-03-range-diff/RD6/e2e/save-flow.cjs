// ガイドの保存の流れ(差分の表示): 送る内容・保存の後の baseline・待つ間の編集・元に戻す・失敗
const { chromium } = require('playwright');
const path = require('path');
const { sleep, attachLogs, cellBox, clickCell, dblCell, snapshot, cellText, takeLog, writeJson } = require('./lib.cjs');
const out = path.join(__dirname, '..', 'out', 'save-flow');
const H = 'orders';
const BASE = process.env.BASE || 'http://localhost:5676';
const small = (s) => ({ ch: { rowCount: s.changes.rowCount, cellCount: s.changes.cellCount, addedCount: s.changes.addedCount, removedCount: s.changes.removedCount }, unsavedCells: s.unsavedCells.length, addedRows: s.addedRows, summary: s.summary, message: s.message, canUndo: s.canUndo, bar: (s.bottomBar || '').split('\n').filter((x) => /追加|削除|変更/.test(x)).join(' ') });

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  const logs = [];
  attachLogs(page, logs);
  const r = {};
  await page.goto(`${BASE}/?view=orders&diff=1&deco=1`);
  await page.waitForSelector('.ssg-body-row');
  await sleep(600);
  await page.click('[data-testid="import"]');
  await sleep(800);
  r.afterImport = small(await snapshot(page, H));
  // 1) 備考を後ろに空白つきで
  await dblCell(page, 'J-00002', 'note', H);
  await page.keyboard.type('メモ  ');
  await page.keyboard.press('Enter');
  await sleep(150);
  // 2) 入力行で 1 行足す
  await page.click('[data-testid="next-cell"]');
  await sleep(300);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('F2');
  await page.keyboard.type('保存テスト品');
  await page.keyboard.press('Tab');
  await page.keyboard.type('2');
  await page.keyboard.press('Tab');
  await page.keyboard.type('500');
  await page.keyboard.press('Enter');
  await sleep(300);
  await page.keyboard.press('Escape');
  // 3) 右クリックで 1 行消す
  const b = await cellBox(page, 'J-00004', 'product', H);
  await page.mouse.click(b.x, b.y, { button: 'right' });
  await sleep(300);
  await page.getByRole('menuitem', { name: 'この行を削除' }).click();
  await sleep(300);
  r.beforeSave = small(await snapshot(page, H));
  await takeLog(page);
  // 4) 保存 → 待つ間に J-00003 の備考を直す
  await page.click('[data-testid="save"]');
  await sleep(100);
  await dblCell(page, 'J-00003', 'note', H);
  await page.keyboard.type('待つ間');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('[data-testid="message"]')?.textContent?.includes('保存しました'), null, { timeout: 5000 });
  await sleep(600);
  const log = await takeLog(page);
  const payload = log.find((x) => x.kind === 'server:saveOrders')?.data;
  r.payload = payload && { insert: payload.insert.map((x) => `${x.id}:${x.product}:${x.qty}:${x.price}`), update: payload.update.length, updateKeys: payload.update.slice(0, 5).map((u) => `${u.id}:${u.columnKeys.join(',')}`), updateHasJ2: payload.update.find((u) => u.id === 'J-00002'), updateHasJ3: !!payload.update.find((u) => u.id === 'J-00003'), delete: payload.delete };
  r.afterSave = small(await snapshot(page, H));
  r.afterSaveCells = { j2: await cellText(page, 'J-00002', 'note'), j3: await cellText(page, 'J-00003', 'note') };
  r.afterSaveUnsaved = (await snapshot(page, H)).unsavedCells;
  r.baselineJ2 = await page.evaluate(() => window.__rd6.handles.ordersApp.baseline.find((x) => x.id === 'J-00002')?.note);
  await page.screenshot({ path: path.join(out, '01-after-save.png') });
  // 5) 保存の後に元に戻す(グリッドにフォーカス)
  await clickCell(page, 'J-00010', 'customer', H);
  await page.keyboard.press('Control+z');
  await sleep(400);
  r.undo1 = small(await snapshot(page, H));
  r.undo1Cells = { j3: await cellText(page, 'J-00003', 'note') };
  await page.keyboard.press('Control+z');
  await sleep(400);
  r.undo2 = small(await snapshot(page, H));
  r.undo2J4 = await page.evaluate(() => !!window.__rd6.handles.ordersApp.rows.find((x) => x.id === 'J-00004'));
  await page.keyboard.press('Control+y');
  await page.keyboard.press('Control+y');
  await sleep(400);
  r.redo = small(await snapshot(page, H));
  // 6) 失敗する保存
  await page.check('[data-testid="fail"]');
  await dblCell(page, 'J-00005', 'note', H);
  await page.keyboard.type('失敗テスト');
  await page.keyboard.press('Enter');
  await sleep(200);
  const before = small(await snapshot(page, H));
  await page.click('[data-testid="save"]');
  await page.waitForFunction(() => document.querySelector('[data-testid="message"]')?.textContent?.includes('失敗'), null, { timeout: 5000 });
  await sleep(300);
  r.failBefore = before;
  r.failAfter = small(await snapshot(page, H));
  await page.screenshot({ path: path.join(out, '02-after-fail.png') });
  r.console = logs;
  writeJson(path.join(out, 'results.json'), r);
  console.log(JSON.stringify(r, null, 1).slice(0, 6000));
  await browser.close();
})();
