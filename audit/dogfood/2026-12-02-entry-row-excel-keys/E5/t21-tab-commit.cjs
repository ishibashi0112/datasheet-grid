// 下書きの最後の列で Tab → 次の入力行の最初の列へ。そのまま打ち続けられるか
const { open, rowsLen } = require('./lib.cjs');
(async () => {
  for (const editingLast of [false, true]) {
    const { browser, page } = await open('?rows=30', { height: 820 });
    await page.click('#btn-add'); await page.keyboard.type('t-1');
    const info = async (label) => console.log((editingLast ? '[editing last]' : '[not editing]'), label, JSON.stringify({ rows: await rowsLen(page), active: await page.evaluate(() => window.__e5.grid().getActiveCell()), focus: await page.evaluate(() => document.activeElement?.tagName + '.' + document.activeElement?.className), state: await page.evaluate(() => document.querySelector('.ssg-body-row--new[data-pane=left]')?.getAttribute('data-ssg-new-row')) }));
    for (let i = 0; i < 6; i++) { await page.keyboard.press("Tab"); }
    await info('at dueDate');
    if (editingLast) { await page.keyboard.type("2027-05-01"); await info('editing dueDate'); }
    await page.keyboard.press('Tab'); await page.waitForTimeout(250);
    await info('after last Tab');
    await page.keyboard.type('t-2'); await page.waitForTimeout(150);
    await info('typed t-2');
    console.log('  last row', JSON.stringify(await page.evaluate(() => window.__e5.rows().at(-1))));
    await browser.close();
  }
})();
