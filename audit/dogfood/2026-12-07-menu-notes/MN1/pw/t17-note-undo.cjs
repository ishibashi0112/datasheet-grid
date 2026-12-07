const { open, menuItems, rightClick, click, clickMenu, logSince, logLen, bar } = require('./common.cjs');
const mark = (page, rk, ck) => page.evaluate(([rk, ck]) => document.querySelector(`[aria-label="部品の在庫"] [data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`)?.getAttribute('aria-description') ?? null, [rk, ck]);
(async () => {
  const { browser, page, consoleMsgs } = await open();
  await page.evaluate(() => window.__mn1.setFailMode('never'));
  await rightClick(page, 'part-3', 'name');
  await clickMenu(page, '上に行を挿入');
  // 挿入した行(new-1)にメモ
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  console.log('新しい行のメモ画面', await page.evaluate(() => document.querySelector('.ssg-note-editor')?.getAttribute('aria-label')));
  await page.keyboard.type('新しく登録する部品');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  console.log('new-1 の印', await mark(page, 'new-1', 'name'));
  // 値も入れる
  await page.keyboard.press('Enter');
  await page.keyboard.type('Test part');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  console.log('値', await page.evaluate(() => window.__mn1.rows().find((r) => r.id === 'new-1')?.name));
  // Ctrl+Z を 2 回(値 → 挿入)
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  console.log('Ctrl+Z 1: 値', await page.evaluate(() => window.__mn1.rows().find((r) => r.id === 'new-1')?.name), '印', await mark(page, 'new-1', 'name'));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('Ctrl+Z 2: 行ある?', await page.evaluate(() => window.__mn1.rows().some((r) => r.id === 'new-1')), 'notes', JSON.stringify(await page.evaluate(() => window.__mn1.notes().filter((n) => n.rowKey === 'new-1'))), 'part-3 の品名の印', await mark(page, 'part-3', 'name'));
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(300);
  console.log('Ctrl+Y: 行ある?', await page.evaluate(() => window.__mn1.rows().some((r) => r.id === 'new-1')), '印', await mark(page, 'new-1', 'name'));
  // メモは元に戻すに入らない: メモを書いてから Ctrl+Z
  await click(page, 'part-6', 'name');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.type('メモ X');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('メモの後の Ctrl+Z: メモ', await mark(page, 'part-6', 'name'), 'new-1 ある?', await page.evaluate(() => window.__mn1.rows().some((r) => r.id === 'new-1')));
  console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
  await browser.close();
})();
