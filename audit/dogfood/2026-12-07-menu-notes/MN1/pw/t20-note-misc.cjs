const { open, menuItems, rightClick, click, clickMenu, logSince, logLen, bar } = require('./common.cjs');
const changes = async (page, n) => (await logSince(page, n)).filter((e) => e.kind.startsWith('notes:')).map((e) => `${e.change.type} ${e.change.rowKey}/${e.change.columnKey} ${JSON.stringify(e.change.note?.text ?? null)}`);
const focused = (page) => page.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName}.${a.className.slice(0, 30)}:${(a.textContent || '').slice(0, 10)}` : null; });
const editorOpen = (page) => page.evaluate(() => document.querySelector('.ssg-note-editor')?.getAttribute('aria-label') ?? null);
(async () => {
  const { browser, page, consoleMsgs } = await open();
  await page.evaluate(() => window.__mn1.setFailMode('never'));
  // A. メモを開いたまま別のセルを右クリック
  let n = await logLen(page);
  await click(page, 'part-2', 'name');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.type('右クリックの前');
  await rightClick(page, 'part-6', 'memo');
  console.log('A 右クリック後: メモ画面', await editorOpen(page), 'メニュー', !!(await menuItems(page)), await changes(page, n));
  await page.keyboard.press('Escape');
  // B. Tab で回る
  await click(page, 'part-1', 'name');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  const seq = [];
  for (let i = 0; i < 5; i++) { await page.keyboard.press('Tab'); seq.push(await focused(page) + ' open=' + !!(await editorOpen(page))); }
  console.log('B Tab:', seq);
  await page.keyboard.press('Shift+Tab');
  console.log('  Shift+Tab', await focused(page));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  // C. セルを編集中の Shift+F2
  await click(page, 'part-4', 'name');
  await page.keyboard.press('F2');
  await page.waitForTimeout(200);
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  console.log('C 編集中 Shift+F2: メモ画面', await editorOpen(page), 'focus', await focused(page));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('  openCellNote 編集中', await page.evaluate(async () => { const g = window.__mn1.grid(); g.startEditing?.(); await new Promise((r) => setTimeout(r, 100)); return g.openCellNote(); }));
  await page.keyboard.press('Escape');
  // D. 上部バーのグローバルフィルターを押す(グリッドの中の入力欄)
  n = await logLen(page);
  await click(page, 'part-3', 'name');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.type('上部バーを押す');
  await page.getByPlaceholder('グローバルフィルター').click();
  await page.waitForTimeout(300);
  console.log('D 上部バーを押した: メモ画面', await editorOpen(page), await changes(page, n), 'focus', await focused(page));
  // E. Mantine のボタン(表の外)を押す
  n = await logLen(page);
  await click(page, 'part-7', 'memo');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.type('外のボタン');
  await page.getByRole('button', { name: 'ダーク' }).click();
  await page.waitForTimeout(400);
  console.log('E 外のボタン: メモ画面', await editorOpen(page), await changes(page, n));
  await page.getByRole('button', { name: 'ライト' }).click();
  // F. ブラウザのタブを離れる(blur)
  n = await logLen(page);
  await click(page, 'part-8', 'memo');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.type('タブを離れる');
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.waitForTimeout(300);
  console.log('F window blur: メモ画面', await editorOpen(page), await changes(page, n));
  await page.keyboard.press('Escape');
  // G. 書き換えずに外を押す → 呼ばない
  n = await logLen(page);
  await click(page, 'part-1', 'name');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await click(page, 'part-9', 'memo');
  await page.waitForTimeout(300);
  console.log('G 書き換えずに外: メモ画面', await editorOpen(page), await changes(page, n));
  // H. 空白だけにして保存
  n = await logLen(page);
  await click(page, 'part-1', 'name');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('   ');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  console.log('H 空白だけで保存', await changes(page, n), 'notes', JSON.stringify(await page.evaluate(() => window.__mn1.notes().find((x) => x.rowKey === 'part-1'))));
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
