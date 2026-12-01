const { open, BASE } = require('./lib.cjs');
const { mk } = require('./common.cjs');
const out = [];
const { log, cmp, menuItems, changes } = mk(out);
const c = (page, rk, ck) => page.locator(`.ssg-body-row[data-row-key="${rk}"] .ssg-body-cell[data-ssg-col-key="${ck}"]`).first();
async function edit(page, rk, ck, text) { await c(page, rk, ck).click(); await page.keyboard.type(text); await page.keyboard.press('Enter'); }
async function ctx(page, rk, ck) { await c(page, rk, ck).click({ button: 'right' }); await page.waitForTimeout(300); const m = await menuItems(page); await page.keyboard.press('Escape'); await page.waitForTimeout(100); return m; }
(async () => {
  const { browser, page, logs } = await open();
  await page.goto(BASE + '/lab', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell[data-ssg-col-key="b"]');
  // a) 取り消しの項目の出方
  await edit(page, '1', 'b', 'B1');
  log('row1 has 1 unsaved (b). right-click 1:b ->', await ctx(page, '1', 'b'));
  log('right-click clean 1:c in that row ->', await ctx(page, '1', 'c'));
  await edit(page, '1', 'c', '10');
  log('row1 has b,c. right-click 1:b ->', await ctx(page, '1', 'b'));
  // 範囲 1:b..2:c(未保存は row1 の 2 つだけ)
  await c(page, '1', 'b').click();
  await page.keyboard.down('Shift'); await c(page, '2', 'c').click(); await page.keyboard.up('Shift');
  log('range 1:b..2:c (only row1 b,c unsaved), right-click 2:b ->', await ctx(page, '2', 'b'));
  log('  right-click 1:b ->', await ctx(page, '1', 'b'));
  await edit(page, '3', 'b', 'B3');
  await c(page, '1', 'b').click();
  await page.keyboard.down('Shift'); await c(page, '3', 'c').click(); await page.keyboard.up('Shift');
  log('range 1:b..3:c (row1 b,c + row3 b), right-click 2:c ->', await ctx(page, '2', 'c'));
  // 行番号
  const rh = page.locator('.ssg-body-row[data-row-key="3"] .ssg-row-header-cell').first();
  await rh.click({ button: 'right' }); await page.waitForTimeout(300);
  log('row header 3 (1 unsaved) ->', await menuItems(page)); await page.keyboard.press('Escape');
  // b) 列を columns から外す / 戻す
  await page.evaluate(() => window.__setShowC(false));
  await page.waitForTimeout(300);
  const ch1 = await changes(page);
  log('after removing column c from columns: changes', ch1.rowCount, ch1.cellCount, JSON.stringify(ch1.rows.map((r) => [r.k, r.cols])), 'chip', await page.evaluate(() => document.querySelector('.ssg-bar-chip--unsaved')?.textContent), 'rowheaders', await page.evaluate(() => [...document.querySelectorAll('.ssg-row-header-cell--unsaved')].map((e) => e.textContent)));
  await page.evaluate(() => window.__setShowC(true));
  await page.waitForTimeout(300);
  await cmp(page, 'after restoring column c');
  // c) 固定列の入力エラー(横スクロールで中央の列の文字が透けるか)
  await c(page, '4', 'a').click();
  await page.keyboard.press('Delete');
  await page.evaluate(() => window.__grid.setScrollPosition({ left: 150 }));
  await page.waitForTimeout(300);
  await page.mouse.move(600, 10);
  await page.screenshot({ path: '../shots/50-lab-pinned-invalid.png', clip: { x: 0, y: 0, width: 560, height: 320 } });
  // d) アクティブセルと選択の枠と三角の重なり(拡大)
  await page.evaluate(() => window.__grid.setScrollPosition({ left: 0 }));
  await page.waitForTimeout(200);
  await c(page, '1', 'b').click();
  await page.mouse.move(600, 10);
  await page.waitForTimeout(200);
  const box = await c(page, '1', 'b').boundingBox();
  await page.screenshot({ path: '../shots/51-lab-active-on-unsaved.png', clip: { x: box.x - 10, y: box.y - 10, width: 60, height: 50 } });
  log('LOGS', logs.filter((l) => l.type !== 'log' && l.type !== 'info'));
  require('fs').writeFileSync('../out-t9.txt', out.join('\n'));
  await browser.close();
})();
