const { open, gotoRoster, cell } = require('./lib.cjs');
const { mk } = require('./common.cjs');
const out = [];
const { log, cmp, menuItems } = mk(out);
(async () => {
  const { browser, page, logs } = await open();
  await gotoRoster(page);
  // 3 行 × 2 列を直す
  for (const [rk, val] of [['E00010', 'Sakura T.'], ['E00011', 'Ken Y.'], ['E00012', 'Miyu W.']]) {
    await (await cell(page, rk, 'nameEn')).click();
    await page.keyboard.type(val);
    await page.keyboard.press('Tab');
    await page.keyboard.type('x@example.com');
    await page.keyboard.press('Enter');
  }
  await page.waitForTimeout(200);
  await cmp(page, 'edited 3x2');
  // 未保存でないセルを右クリック
  await (await cell(page, 'E00001', 'nameEn')).click({ button: 'right' });
  await page.waitForTimeout(300);
  log('menu on clean cell:', await menuItems(page));
  await page.keyboard.press('Escape');
  // 未保存のセルを右クリック(選択外)
  await (await cell(page, 'E00010', 'nameEn')).click({ button: 'right' });
  await page.waitForTimeout(300);
  log('menu on unsaved cell:', await menuItems(page));
  await page.screenshot({ path: '../shots/10-context-cell.png', clip: { x: 0, y: 240, width: 900, height: 400 } });
  // 「このセル」を選ぶ
  await page.locator('.ssg-menu-panel [role="menuitem"]').first().click();
  await page.waitForTimeout(200);
  await cmp(page, 'after revert cell');
  // 行番号を右クリック
  const rh = page.locator('.ssg-body-row[data-row-key="E00011"] .ssg-row-header-cell').first();
  await rh.click({ button: 'right' });
  await page.waitForTimeout(300);
  log('menu on row header:', await menuItems(page));
  await page.locator('.ssg-menu-panel [role="menuitem"]').first().click();
  await page.waitForTimeout(200);
  await cmp(page, 'after revert row');
  // Ctrl+Z で取り消しを戻す
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  await cmp(page, 'undo revert row');
  // 範囲を選んで右クリック(E00010..E00012 × nameEn..email)
  await (await cell(page, 'E00010', 'nameEn')).click();
  await page.keyboard.down('Shift');
  await (await cell(page, 'E00012', 'email')).click();
  await page.keyboard.up('Shift');
  await (await cell(page, 'E00011', 'email')).click({ button: 'right' });
  await page.waitForTimeout(300);
  log('menu on range:', await menuItems(page));
  await page.screenshot({ path: '../shots/11-context-range.png', clip: { x: 0, y: 240, width: 900, height: 400 } });
  const items = page.locator('.ssg-menu-panel [role="menuitem"]');
  const n = await items.count();
  for (let i = 0; i < n; i++) {
    const t = await items.nth(i).textContent();
    if (/selection|range|selected/i.test(t)) { await items.nth(i).click(); break; }
  }
  await page.waitForTimeout(200);
  await cmp(page, 'after revert selection');
  // キーボードでメニュー(Shift+F10)
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(200);
  await (await cell(page, 'E00012', 'email')).click();
  await page.keyboard.press('Shift+F10');
  await page.waitForTimeout(300);
  log('menu via Shift+F10:', await menuItems(page), 'focused:', await page.evaluate(() => document.activeElement?.textContent?.trim()));
  await page.keyboard.press('Escape');
  // revertChanges() で全部取り消す(Discard all)
  await page.click('#discard');
  await page.waitForTimeout(200);
  await cmp(page, 'discard all');
  log('status:', await page.textContent('#status'));
  await page.click('#undo');
  await page.waitForTimeout(200);
  await cmp(page, 'undo discard all (toolbar)');
  log('LOGS', logs.filter((l) => l.type !== 'log' && l.type !== 'info'));
  require('fs').writeFileSync('../out-t2.txt', out.join('\n'));
  await browser.close();
})();
