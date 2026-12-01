const { open, gotoRoster, cell, BASE } = require('./lib.cjs');
const { mk } = require('./common.cjs');
const out = [];
const { log, cmp, changes, menuItems } = mk(out);
const val = (page, rk, ck) => page.evaluate(([rk, ck]) => { const c = document.querySelector(`.ssg-body-row[data-row-key="${rk}"] .ssg-body-cell[data-ssg-col-key="${ck}"]`); return c ? c.textContent : null; }, [rk, ck]);
async function edit(page, rk, ck, text) {
  await (await cell(page, rk, ck)).click();
  await page.keyboard.type(text);
  await page.keyboard.press('Enter');
}
(async () => {
  const { browser, page, logs } = await open();
  await gotoRoster(page);
  await page.selectOption('#fail-mode', 'none');
  // 1) 外からの更新の後の「このセルの変更を取り消す」
  await edit(page, 'E00001', 'phone', '090-1111-2222');
  await page.click('#hr-sync');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  log('R1 phone after sync:', await val(page, 'E00001', 'phone'), 'server has 06-0000-0000');
  await (await cell(page, 'E00001', 'phone')).click({ button: 'right' });
  await page.waitForTimeout(300);
  log('R1 menu:', await menuItems(page));
  await page.locator('.ssg-menu-panel [role="menuitem"]').first().click();
  await page.waitForTimeout(300);
  await cmp(page, 'R1 after revert cell');
  log('R1 phone after revert:', await val(page, 'E00001', 'phone'));
  // 2) 未保存のまま別のページへ移って戻る
  await edit(page, 'E00005', 'nameEn', 'Naoki H. (unsaved)');
  await cmp(page, 'N1 before navigate');
  await page.click('#nav-about');
  await page.waitForURL('**/about');
  await page.waitForTimeout(500);
  log('N1 on about page; dialogs so far:', logs.filter((l) => l.type === 'dialog'));
  await page.click('#back-to-roster');
  await page.waitForURL('**/employees');
  await page.waitForSelector('.ssg-body-cell[data-ssg-col-key="nameEn"]');
  await page.waitForTimeout(800);
  await cmp(page, 'N2 after coming back');
  log('N2 nameEn E00005:', await val(page, 'E00005', 'nameEn'));
  // ブラウザの戻る
  await edit(page, 'E00006', 'nameEn', 'Aya S. (unsaved)');
  await page.click('#nav-about');
  await page.waitForURL('**/about');
  await page.goBack();
  await page.waitForSelector('.ssg-body-cell[data-ssg-col-key="nameEn"]');
  await page.waitForTimeout(800);
  await cmp(page, 'N3 after browser back');
  // 3) 未保存のまま再読み込み → beforeunload
  await edit(page, 'E00007', 'nameEn', 'Ken S. (unsaved)');
  await page.waitForTimeout(300);
  const before = logs.length;
  try {
    await page.reload({ waitUntil: 'networkidle', timeout: 15000 });
  } catch (e) { log('reload error', String(e).slice(0, 200)); }
  log('N4 dialogs on reload:', logs.slice(before).filter((l) => l.type === 'dialog'));
  log('LOGS', logs.filter((l) => l.type !== 'log' && l.type !== 'info'));
  require('fs').writeFileSync('../out-t5.txt', out.join('\n'));
  await browser.close();
})();
