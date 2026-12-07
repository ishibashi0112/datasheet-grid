const { open, cellCenter, waitLoaded, menuItems, clickMenu, sleep } = require('./lib.cjs');
const noteAt = (page, rowKey, col) => page.evaluate(([r, c]) => window.__app.getNotes().find((n) => String(n.rowKey) === r && n.columnKey === c)?.text ?? null, [String(rowKey), col]);
const serverNote = (page, rowKey, col) => page.evaluate(([r, c]) => window.__app.getServerNotes().find((n) => String(n.rowKey) === r && n.columnKey === c)?.text ?? null, [String(rowKey), col]);
const hasMark = (page, rowKey, col) => page.evaluate(([r, c]) => document.querySelector(`[role="row"][data-row-key="${r}"] [data-ssg-col-key="${c}"]`)?.classList.contains('ssg-body-cell--has-note'), [String(rowKey), col]);
const cellText = (page, rowKey, colKey) => page.evaluate(([r, c]) => document.querySelector(`[role="row"][data-row-key="${r}"] [data-ssg-col-key="${c}"]`)?.textContent, [String(rowKey), colKey]);
const toasts = (page) => page.evaluate(() => [...document.querySelectorAll('.toast')].map((t) => t.textContent));
async function addNote(page, rowKey, col, text, how = 'menu') {
  const c = await cellCenter(page, rowKey, col);
  if (how === 'menu') {
    await page.mouse.click(c.x, c.y, { button: 'right' });
    await page.getByRole('menuitem', { name: /^メモを(追加|編集)$/ }).click();
  } else {
    await page.mouse.click(c.x, c.y);
    await page.keyboard.press('Shift+F2');
  }
  await page.waitForSelector('[role="dialog"] textarea');
  await page.keyboard.press('Control+a');
  await page.keyboard.type(text);
  await page.keyboard.press('Control+Enter');
}
(async () => {
  const { browser, page, logs } = await open();
  await waitLoaded(page);
  await page.waitForTimeout(800);
  // a) メモの保存の失敗で戻る
  await page.evaluate(() => { window.__app.serverControls.forceFailNextNote = 1; window.__app.serverControls.noteDelay = 600; });
  await addNote(page, 4, 'name', '失敗するメモ');
  await page.waitForTimeout(100);
  console.log('a) 直後 note:', await noteAt(page, 4, 'name'), 'mark:', await hasMark(page, 4, 'name'));
  await page.waitForTimeout(900);
  console.log('   失敗の後 note:', await noteAt(page, 4, 'name'), 'mark:', await hasMark(page, 4, 'name'), 'server:', await serverNote(page, 4, 'name'), 'toasts:', await toasts(page));
  // b) 失敗で戻る間にもう一度書く
  await page.evaluate(() => { window.__app.serverControls.forceFailNextNote = 1; window.__app.serverControls.noteDelay = 1500; });
  await addNote(page, 5, 'name', 'A の文');
  await page.waitForTimeout(300);
  await page.evaluate(() => { window.__app.serverControls.noteDelay = 300; });
  await addNote(page, 5, 'name', 'B の文', 'key');
  await page.waitForTimeout(2000);
  console.log('b) 最後 note:', await noteAt(page, 5, 'name'), 'server:', await serverNote(page, 5, 'name'), 'mark:', await hasMark(page, 5, 'name'));
  // c) 値の保存の失敗(メモのあるセル)
  await page.evaluate(() => { window.__app.serverControls.noteDelay = 200; });
  await addNote(page, 6, 'kana', 'カナの確認待ち');
  await page.waitForTimeout(500);
  await page.evaluate(() => { window.__app.serverControls.forceFailNextWrite = 1; window.__app.serverControls.writeDelay = 800; });
  let c = await cellCenter(page, 6, 'kana');
  const before = await cellText(page, 6, 'kana');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.type('ヤマダショウジカブシキガイシャ');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('c) 保存中 value:', await cellText(page, 6, 'kana'), 'note:', await noteAt(page, 6, 'kana'), 'mark:', await hasMark(page, 6, 'kana'));
  await page.waitForTimeout(1200);
  console.log('   失敗の後 value:', await cellText(page, 6, 'kana'), '(元', before, ') note:', await noteAt(page, 6, 'kana'), 'mark:', await hasMark(page, 6, 'kana'), 'toasts:', await toasts(page));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN4/shots/08-value-fail.png' });
  // d) 値の保存中にメモを書く → 値の保存が失敗
  await page.evaluate(() => { window.__app.serverControls.forceFailNextWrite = 1; window.__app.serverControls.writeDelay = 1500; });
  c = await cellCenter(page, 7, 'kana');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.type('スズキブッサン2');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  await addNote(page, 7, 'kana', '保存中に書いたメモ');
  await page.waitForTimeout(2000);
  console.log('d) value:', await cellText(page, 7, 'kana'), 'note:', await noteAt(page, 7, 'kana'), 'server note:', await serverNote(page, 7, 'kana'), 'mark:', await hasMark(page, 7, 'kana'));
  // e) 値の保存中に右クリックのメニュー
  await page.evaluate(() => { window.__app.serverControls.writeDelay = 2500; });
  c = await cellCenter(page, 8, 'kana');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.type('ワタナベ');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  c = await cellCenter(page, 8, 'kana');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(200);
  console.log('e) 保存中のセルのメニュー:', JSON.stringify(await menuItems(page)));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(2800);
  await page.evaluate(() => { window.__app.serverControls.writeDelay = null; window.__app.serverControls.noteDelay = null; });
  console.log('notes changes:', JSON.stringify(await page.evaluate(() => window.__app.noteChangeLog.map((e) => [e.change.type, e.change.rowKey, e.change.columnKey, e.change.note?.text ?? null, e.change.previous?.text ?? null]))));
  console.log('server saves:', JSON.stringify(await page.evaluate(() => window.__app.serverLog.filter((e) => e.type === 'saveNote').map((e) => [e.change.type, e.change.rowKey, e.change.note?.text ?? null, e.result]))));
  console.log(logs.join('\n'));
  await browser.close();
})();
