const { open, gotoRoster, cell } = require('./lib.cjs');
const { mk } = require('./common.cjs');
const out = [];
const { log, cmp, changes } = mk(out);
const val = (page, rk, ck) => page.evaluate(([rk, ck]) => { const c = document.querySelector(`.ssg-body-row[data-row-key="${rk}"] .ssg-body-cell[data-ssg-col-key="${ck}"]`); return c ? c.textContent : null; }, [rk, ck]);
async function edit(page, rk, ck, text) {
  await (await cell(page, rk, ck)).click();
  await page.keyboard.type(text);
  await page.keyboard.press('Enter');
}
async function waitSaved(page) {
  await page.waitForFunction(() => !document.querySelector('#save').textContent.includes('Saving'), null, { timeout: 15000 });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1000);
}
(async () => {
  const mode = process.argv[2] || 'overlay';
  const { browser, page, logs } = await open();
  await gotoRoster(page, '/employees' + (mode === 'overlay' ? '' : '?sync=' + mode));
  log('MODE', mode);
  await page.selectOption('#fail-mode', 'none');
  // 直す: E00001 の office(phone も)、E00002 の nameEn
  await edit(page, 'E00001', 'phone', '090-1111-2222');
  await edit(page, 'E00002', 'nameEn', 'Misaki N.');
  await edit(page, 'E00003', 'phone', '06-0000-0000'); // 外から来る値と同じ値に先に直しておく
  await cmp(page, 'E1 before sync');
  log('E1 canUndo:', await page.evaluate(() => window.__grid.canUndo()));
  await page.click('#hr-sync');
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  await cmp(page, 'E2 after HR sync');
  log('E2 values phone:', await val(page, 'E00001', 'phone'), await val(page, 'E00002', 'phone'), await val(page, 'E00003', 'phone'), 'office:', await val(page, 'E00001', 'office'), 'nameEn2:', await val(page, 'E00002', 'nameEn'));
  log('E2 canUndo:', await page.evaluate(() => window.__grid.canUndo()));
  log('E2 changes', (await changes(page)).rows);
  // undo
  await (await cell(page, 'E00010', 'notes')).click();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  await cmp(page, 'E2u after Ctrl+Z');
  log('E2u values phone:', await val(page, 'E00001', 'phone'), await val(page, 'E00003', 'phone'), 'office', await val(page, 'E00001', 'office'), 'nameEn2:', await val(page, 'E00002', 'nameEn'));
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(300);
  await cmp(page, 'E2r after Ctrl+Y');
  // 保存: E00001 phone は原本(=元の電話)と今のサーバー(06-0000-0000)が違うので競合
  await page.click('#save');
  await waitSaved(page);
  await cmp(page, 'E3 after save (conflict on E00001?)');
  log('E3 status:', await page.textContent('#status'));
  log('E3 changes', (await changes(page)).rows);
  log('LOGS', logs.filter((l) => l.type !== 'log' && l.type !== 'info'));
  require('fs').writeFileSync(`../out-t4-${mode}.txt`, out.join('\n'));
  await browser.close();
})();
