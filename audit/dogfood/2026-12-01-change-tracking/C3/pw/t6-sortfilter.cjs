const { open, gotoRoster, cell } = require('./lib.cjs');
const { mk } = require('./common.cjs');
const out = [];
const { log, cmp, changes, menuItems } = mk(out);
async function edit(page, rk, ck, text) {
  await (await cell(page, rk, ck)).click();
  await page.keyboard.type(text);
  await page.keyboard.press('Enter');
}
(async () => {
  const { browser, page, logs } = await open();
  await gotoRoster(page);
  await edit(page, 'E00001', 'nameEn', 'Zed First');
  await edit(page, 'E00003', 'salary', '999000');
  await edit(page, 'E00004', 'nameEn', 'Aaron Kimura');
  await cmp(page, 'S0 edits');
  // 遠くまでスクロールして直す
  await page.evaluate(() => window.__grid.scrollToRow(1500, { align: 'center' }));
  await page.waitForTimeout(500);
  await edit(page, 'E01501', 'nameEn', 'Far Away');
  await cmp(page, 'S1 far edit');
  // 中くらいのスクロール(マウスホイール)
  await page.mouse.move(700, 500);
  for (let i = 0; i < 10; i++) { await page.mouse.wheel(0, -400); await page.waitForTimeout(50); }
  await page.waitForTimeout(300);
  await cmp(page, 'S2 after wheel up');
  // 横スクロール
  for (let i = 0; i < 5; i++) { await page.mouse.wheel(400, 0); await page.waitForTimeout(50); }
  await page.waitForTimeout(300);
  await cmp(page, 'S3 after wheel right');
  await page.keyboard.press('Control+Home');
  await page.waitForTimeout(500);
  await cmp(page, 'S4 Ctrl+Home');
  // 列メニューで Name (EN) を並べ替え
  const header = page.locator('.ssg-header-cell[data-ssg-col-key="nameEn"], [role="columnheader"]:has-text("Name (EN)")').first();
  await header.hover();
  await page.waitForTimeout(200);
  const btn = header.locator('button').last();
  await btn.click();
  await page.waitForTimeout(300);
  log('column menu:', await page.evaluate(() => [...document.querySelectorAll('.ssg-menu-panel [role^="menuitem"]')].map((i) => i.textContent.trim())));
  await page.screenshot({ path: '../shots/20-colmenu.png' });
  const asc = page.locator('.ssg-menu-panel [role^="menuitem"]').filter({ hasText: /Ascending|A to Z|Sort asc/i }).first();
  await asc.click();
  await page.waitForTimeout(500);
  log('top rows after sort:', await page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-row[data-pane="left"][data-row-key]')].map((r) => r.getAttribute('data-row-key')))].slice(0, 5)));
  await cmp(page, 'S5 sorted asc by nameEn');
  // 全体フィルター
  await page.fill('input[placeholder="Filter all columns"]', 'Kimura');
  await page.waitForTimeout(800);
  await cmp(page, 'S6 global filter Kimura');
  log('S6 bar:', await page.evaluate(() => document.querySelector('.ssg-bottom-bar, [class*="bottom-bar"]')?.textContent));
  await page.screenshot({ path: '../shots/21-filtered.png' });
  // 絞り込み中に見えていない行の変更も getChanges に入るか
  const c = await changes(page);
  log('S6 changes keys (should include hidden E00001,E00003,E01501):', c.rows.map((r) => r.k));
  // 絞り込み中に Discard all
  await page.click('#discard');
  await page.waitForTimeout(300);
  await cmp(page, 'S7 discard all while filtered');
  await page.keyboard.press('Control+z');
  await page.click('#undo').catch(() => {});
  await page.waitForTimeout(300);
  await cmp(page, 'S8 undo discard while filtered');
  await page.fill('input[placeholder="Filter all columns"]', '');
  await page.waitForTimeout(800);
  await cmp(page, 'S9 filter cleared');
  log('LOGS', logs.filter((l) => l.type !== 'log' && l.type !== 'info'));
  require('fs').writeFileSync('../out-t6.txt', out.join('\n'));
  await browser.close();
})();
