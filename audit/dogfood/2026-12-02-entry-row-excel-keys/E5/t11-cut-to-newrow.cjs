// 切り取って入力行へ貼る(行の中身を新しい行へ移す)
const { open, changes, rowsLen } = require('./lib.cjs');
const { cell } = require('./flowlib.cjs');
(async () => {
  for (const how of ['click', 'keyboard', 'focusNewRow']) {
    const { browser, page, logs } = await open('?rows=30');
    const val = (key) => page.evaluate((key) => { const r = window.__e5.rows().find((r) => r.id === key); return r && [r.code, r.name]; }, key);
    await (await cell(page, 'L-000005', 'code')).click();
    await page.keyboard.down('Shift'); await (await cell(page, 'L-000006', 'name')).click(); await page.keyboard.up('Shift');
    await page.keyboard.press('Control+x'); await page.waitForTimeout(200);
    const overlay = () => page.evaluate(() => document.querySelectorAll('.ssg-copy-range-overlay').length);
    console.log(how, 'overlay after cut', await overlay());
    if (how === 'click') { await page.evaluate(() => window.__e5.grid().scrollToBottom()); await page.waitForTimeout(200); await page.click('.ssg-body-row--new[data-pane=left] [data-ssg-col-key=code]'); }
    if (how === 'keyboard') { await page.keyboard.press('Control+End'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Home'); }
    if (how === 'focusNewRow') { await page.click('#btn-add'); }
    await page.waitForTimeout(200);
    console.log(how, 'overlay at input row', await overlay(), 'active', await page.evaluate(() => JSON.stringify(window.__e5.grid().getActiveCell())));
    await page.keyboard.press('Control+v'); await page.waitForTimeout(250);
    const c = await changes(page);
    console.log(how, 'rows', await rowsLen(page), 'src', await val('L-000005'), await val('L-000006'), 'added', c.added.map((a) => [a.row.code, a.row.name]), 'cells', c.rows.map((r) => r.key + ':' + r.cols));
    await page.keyboard.press('Control+z'); await page.waitForTimeout(250);
    const c2 = await changes(page);
    console.log(how, 'after undo: rows', await rowsLen(page), 'src', await val('L-000005'), 'added', c2.addedCount, 'cells', c2.cellCount);
    if (logs.length) console.log(logs.map((l) => l.split('\n')[0].slice(0, 150)).join('\n'));
    await browser.close();
  }
})();
