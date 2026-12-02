const { open, changes, active, rowsLen, focusInfo, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open({ dsf: 2, query: process.argv[2] || '' });
  const k = page.keyboard;
  const nr = () => page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'));
  // 「行を追加」ボタンをキーボードで
  await k.press('Tab'); // 保存(disabled) → 行を追加
  console.log('focus', await focusInfo(page));
  await k.press('Enter');
  await page.waitForTimeout(300);
  console.log('after focusNewRow: act', JSON.stringify(await active(page)), 'focus', await focusInfo(page), 'nr', await nr());
  await k.type('2026-12-24');
  await k.press('Tab');
  await page.waitForTimeout(200);
  const box = await page.locator('.ssg-root').boundingBox();
  await page.screenshot({ path: SHOTS + `26a-draft${process.argv[2] ? '-dark' : ''}.png`, clip: { x: box.x, y: box.y + box.height - 160, width: 760, height: 160 } });
  await k.press('Enter'); await k.press('ArrowDown'); await k.press('Enter'); // 社員 → 行
  await page.waitForTimeout(200);
  await page.screenshot({ path: SHOTS + `26b-added${process.argv[2] ? '-dark' : ''}.png`, clip: { x: box.x, y: box.y + box.height - 160, width: 760, height: 160 } });
  // Ctrl+X on new row (empty)
  await k.press('Control+x');
  await page.waitForTimeout(100);
  console.log('Ctrl+X on empty new row clipboard', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())), 'overlays', await page.evaluate(() => document.querySelectorAll('.ssg-copy-range-overlay').length));
  // Meta+Space
  await k.press('ArrowUp');
  await k.press('Meta+Space');
  console.log('Meta+Space sel', await page.evaluate(() => JSON.stringify(window.__e4.grid().getSelection())));
  await k.press('Control+Space');
  console.log('Ctrl+Space sel', await page.evaluate(() => JSON.stringify(window.__e4.grid().getSelection())));
  await k.press('Escape');
  // Ctrl+R on row
  await k.press('ArrowRight'); // → 出勤? 
  console.log('act', JSON.stringify(await active(page)));
  const before = await page.evaluate(() => { const a = window.__e4.grid().getActiveCell(); return window.__e4.rows()[a.row]; });
  await k.press('Control+r');
  await page.waitForTimeout(100);
  const after = await page.evaluate(() => { const a = window.__e4.grid().getActiveCell(); return window.__e4.rows()[a.row]; });
  console.log('Ctrl+R before', JSON.stringify(before), '\n       after ', JSON.stringify(after));
  await browser.close();
  console.log('LOGS:\n' + logs.join('\n'));
})();
