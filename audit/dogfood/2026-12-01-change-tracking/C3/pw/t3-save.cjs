const { open, gotoRoster, cell, BASE } = require('./lib.cjs');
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
  await page.waitForTimeout(500);
}
(async () => {
  // サーバーを初期化
  const { browser, page, logs } = await open();
  await gotoRoster(page);
  await page.evaluate(async () => {}); // noop
  // A) 成功: 正規化される値
  await page.selectOption('#fail-mode', 'none');
  await page.waitForTimeout(300);
  await edit(page, 'E00020', 'email', '  Ken.Sato.NEW@Example.co.jp ');
  await edit(page, 'E00021', 'nameEn', 'Hina  ');
  await edit(page, 'E00022', 'salary', '500000');
  await cmp(page, 'A before save');
  log('A sent:', (await changes(page)).rows);
  await page.click('#save');
  log('A during:', await page.textContent('#save'));
  await waitSaved(page);
  await cmp(page, 'A after save+refresh');
  log('A status:', await page.textContent('#status'));
  log('A values:', await val(page, 'E00020', 'email'), '|', JSON.stringify(await val(page, 'E00021', 'nameEn')), '|', await val(page, 'E00022', 'salary'));
  log('A canUndo:', await page.evaluate(() => window.__grid.canUndo()));
  // Undo after save+refresh
  await (await cell(page, 'E00030', 'phone')).click();
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  await cmp(page, 'A undo after save');
  log('A after undo values:', await val(page, 'E00020', 'email'), '|', JSON.stringify(await val(page, 'E00021', 'nameEn')), '|', await val(page, 'E00022', 'salary'));
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(300);
  await cmp(page, 'A redo');
  // B) 全部失敗
  await page.selectOption('#fail-mode', 'all');
  await page.waitForTimeout(300);
  await edit(page, 'E00040', 'nameEn', 'Fail One');
  await edit(page, 'E00041', 'nameEn', 'Fail Two');
  const beforeB = await changes(page);
  await page.click('#save');
  await waitSaved(page);
  await cmp(page, 'B after failed save');
  log('B status:', await page.textContent('#status'));
  // C) 1 行おきに失敗
  await page.selectOption('#fail-mode', 'odd-rows');
  await page.waitForTimeout(300);
  await page.click('#save');
  await waitSaved(page);
  const c = await cmp(page, 'C after partial save (E00020-22 already saved; E00040,E00041 pending)');
  log('C status:', await page.textContent('#status'));
  log('C values:', await val(page, 'E00040', 'nameEn'), '|', await val(page, 'E00041', 'nameEn'));
  // D) 保存を待つ間に直す
  await page.selectOption('#fail-mode', 'none');
  await page.waitForTimeout(300);
  await edit(page, 'E00050', 'nameEn', 'First value');
  await page.click('#save');
  await page.waitForTimeout(100);
  await edit(page, 'E00050', 'nameEn', 'Second value');
  await edit(page, 'E00051', 'nameEn', 'During save');
  log('D during save:', await page.textContent('#save'));
  await waitSaved(page);
  await cmp(page, 'D after save while editing');
  log('D values:', await val(page, 'E00050', 'nameEn'), '|', await val(page, 'E00051', 'nameEn'), '|', await val(page, 'E00041', 'nameEn'));
  log('D changes:', (await changes(page)).rows);
  log('LOGS', logs.filter((l) => l.type !== 'log' && l.type !== 'info'));
  require('fs').writeFileSync('../out-t3.txt', out.join('\n'));
  await browser.close();
})();
