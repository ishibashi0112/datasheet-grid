const { open, gotoRoster, cell } = require('./lib.cjs');
const { mk } = require('./common.cjs');
const out = [];
const { log, cmp, changes } = mk(out);
const val = (page, rk, ck) => page.evaluate(([rk, ck]) => { const c = document.querySelector(`.ssg-body-row[data-row-key="${rk}"] .ssg-body-cell[data-ssg-col-key="${ck}"]`); return c ? c.textContent : null; }, [rk, ck]);
async function edit(page, rk, ck, text) { await (await cell(page, rk, ck)).click(); await page.keyboard.type(text); await page.keyboard.press('Enter'); }
(async () => {
  const { browser, page, logs } = await open();
  await gotoRoster(page);
  await page.selectOption('#fail-mode', 'none');
  await edit(page, 'E00005', 'nameEn', 'Kept by Activity');
  await edit(page, 'E00006', 'salary', '123000');
  await cmp(page, 'AC1 before navigate');
  await page.click('#nav-about');
  await page.waitForURL('**/about');
  await page.waitForTimeout(800);
  log('AC hidden roster in DOM?', await page.evaluate(() => ({ roots: document.querySelectorAll('.ssg-root').length, unsavedCells: document.querySelectorAll('.ssg-body-cell--unsaved').length })));
  await page.click('#back-to-roster');
  await page.waitForURL('**/employees');
  await page.waitForSelector('.ssg-body-cell[data-ssg-col-key="nameEn"]');
  await page.waitForTimeout(1000);
  await cmp(page, 'AC2 after Link back');
  log('AC2 value:', await val(page, 'E00005', 'nameEn'), 'save:', await page.textContent('#save'), 'canUndo', await page.evaluate(() => window.__grid.canUndo()));
  // 続けて直す・保存
  await edit(page, 'E00007', 'nameEn', 'After back');
  await cmp(page, 'AC3 edit after back');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  await cmp(page, 'AC4 undo after back');
  await page.click('#save');
  await page.waitForFunction(() => !document.querySelector('#save').textContent.includes('Saving'), null, { timeout: 15000 });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500);
  await cmp(page, 'AC5 after save + refresh');
  log('AC5 status', await page.textContent('#status'));
  // ブラウザの戻る / 進む
  await edit(page, 'E00008', 'nameEn', 'Before history back');
  await page.click('#nav-about');
  await page.waitForURL('**/about');
  await page.goBack();
  await page.waitForSelector('.ssg-body-cell[data-ssg-col-key="nameEn"]');
  await page.waitForTimeout(1000);
  await cmp(page, 'AC6 after browser back');
  log('LOGS', logs.filter((l) => l.type !== 'log' && l.type !== 'info'));
  require('fs').writeFileSync('../out-t12.txt', out.join('\n'));
  await browser.close();
})();
