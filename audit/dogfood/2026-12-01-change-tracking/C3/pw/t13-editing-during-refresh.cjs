const { open, gotoRoster, cell } = require('./lib.cjs');
const { mk } = require('./common.cjs');
const out = [];
const { log, cmp, changes } = mk(out);
const val = (page, rk, ck) => page.evaluate(([rk, ck]) => { const c = document.querySelector(`.ssg-body-row[data-row-key="${rk}"] .ssg-body-cell[data-ssg-col-key="${ck}"]`); return c ? c.textContent : null; }, [rk, ck]);
async function edit(page, rk, ck, text) { await (await cell(page, rk, ck)).click(); await page.keyboard.type(text); await page.keyboard.press('Enter'); }
(async () => {
  for (const q of ['', '?sync=applyRows']) {
    const { browser, page, logs } = await open();
    await gotoRoster(page, '/employees' + q);
    log('MODE', q || 'overlay');
    await page.selectOption('#fail-mode', 'none');
    await edit(page, 'E00014', 'nameEn', 'Saved one');
    await page.click('#save');
    // 保存を待つ間に、別のセルで打ちかけのまま
    await (await cell(page, 'E00015', 'nameEn')).click();
    await page.keyboard.type('abc');
    const editorOpen1 = await page.evaluate(() => !!document.querySelector('.ssg-cell-editor input, .ssg-cell-editor textarea'));
    await page.waitForFunction(() => !document.querySelector('#save').textContent.includes('Saving'), null, { timeout: 15000 });
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(1200);
    const editorOpen2 = await page.evaluate(() => { const i = document.querySelector('.ssg-cell-editor input, .ssg-cell-editor textarea'); return i ? i.value : null; });
    log('editor open before/after refresh:', editorOpen1, JSON.stringify(editorOpen2), 'focus:', await page.evaluate(() => document.activeElement?.tagName + '.' + document.activeElement?.className));
    await page.keyboard.type('def');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await cmp(page, 'after typing across refresh');
    log('values:', await val(page, 'E00014', 'nameEn'), '|', await val(page, 'E00015', 'nameEn'));
    log('LOGS', logs.filter((l) => l.type !== 'log' && l.type !== 'info'));
    await browser.close();
  }
  require('fs').writeFileSync('../out-t13.txt', out.join('\n'));
})();
