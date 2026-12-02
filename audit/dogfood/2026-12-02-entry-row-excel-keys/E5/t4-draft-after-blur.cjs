// 編集中にグリッドの外へフォーカスが出て下書きのまま残った後、ハンドルの呼び出しで何が起きるか
const { open, changes, rowsLen } = require('./lib.cjs');
(async () => {
  for (const step of ['getChanges', 'markChangesSaved', 'applyRowsAsSaved', 'clickSaveButtonNoOtherChanges', 'clickSaveButtonWithChange']) {
    const { browser, page, logs } = await open('?rows=50');
    await page.selectOption('#fail-mode', 'never');
    const st = () => page.evaluate(() => document.querySelector('.ssg-body-row--new[data-pane=left]')?.getAttribute('data-ssg-new-row'));
    if (step === 'clickSaveButtonWithChange') {
      await page.dblclick('.ssg-body-row[data-row-key="L-000002"] [data-ssg-col-key="qty"]');
      await page.keyboard.press('Control+a'); await page.keyboard.type('40'); await page.keyboard.press('Enter');
    }
    await page.click('#btn-add');
    await page.keyboard.type('a-1');
    await page.click('#subject');
    await page.waitForTimeout(200);
    const before = { state: await st(), rows: await rowsLen(page) };
    if (step === 'getChanges') { /* nothing */ }
    if (step === 'markChangesSaved') await page.evaluate(() => window.__e5.grid().markChangesSaved());
    if (step === 'applyRowsAsSaved') await page.evaluate(() => window.__e5.grid().applyRows(window.__e5.rows(), { asSaved: true }));
    if (step.startsWith('clickSaveButton')) { await page.click('#btn-save', { force: true }); await page.waitForTimeout(1200); }
    await page.waitForTimeout(200);
    const c = await changes(page);
    console.log(step, 'before', JSON.stringify(before), 'after', JSON.stringify({ state: await st(), rows: await rowsLen(page), added: c.addedCount, msg: await page.textContent('#message'), saveDisabled: await page.isDisabled('#btn-save') }));
    if (logs.length) console.log(logs.join('\n'));
    await browser.close();
  }
})();
