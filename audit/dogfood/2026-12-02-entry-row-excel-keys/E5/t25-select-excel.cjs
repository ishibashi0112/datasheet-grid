// 下書きの途中の選択エディタ(Enter / Tab で選ぶ)、Ctrl+Enter の選択と日付、Ctrl+R
const { open, rowsLen } = require('./lib.cjs');
const { cell } = require('./flowlib.cjs');
(async () => {
  const st = (page) => page.evaluate(() => { const r = document.querySelector('.ssg-body-row--new[data-pane=left]'); return r?.getAttribute('data-ssg-new-row'); });
  for (const pick of ['Enter', 'Tab']) {
    const { browser, page } = await open('?rows=30', { height: 820 });
    await page.click('#btn-add'); await page.keyboard.type('s-1');
    for (let i = 0; i < 5; i++) await page.keyboard.press('Tab'); // -> category
    await page.keyboard.press('Enter'); await page.waitForTimeout(150); // open select
    await page.keyboard.press('ArrowDown'); await page.keyboard.press(pick); await page.waitForTimeout(250);
    console.log(`select in draft, pick with ${pick}: rows`, await rowsLen(page), 'state', await st(page), 'active', JSON.stringify(await page.evaluate(() => window.__e5.grid().getActiveCell())), 'last', JSON.stringify(await page.evaluate(() => { const r = window.__e5.rows().at(-1); return [r.code, r.category]; })));
    await browser.close();
  }
  {
    const { browser, page } = await open('?rows=30', { height: 820 });
    const vals = (col, keys) => page.evaluate(([col, keys]) => keys.map((k) => window.__e5.rows().find((r) => r.id === k)[col]), [col, keys]);
    // Ctrl+Enter on select range: 区分 L-10..L-12
    await (await cell(page, 'L-000010', 'category')).click();
    await page.keyboard.down('Shift'); await (await cell(page, 'L-000012', 'category')).click(); await page.keyboard.up('Shift');
    await page.keyboard.press('Enter'); await page.waitForTimeout(150);
    console.log('select editor open?', await page.evaluate(() => document.activeElement?.className));
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(200);
    console.log('Ctrl+Enter select:', JSON.stringify(await vals('category', ['L-000010', 'L-000011', 'L-000012'])), 'sel', JSON.stringify(await page.evaluate(() => window.__e5.grid().getSelection())));
    // 打ち始めで選択エディタ
    await (await cell(page, 'L-000014', 'category')).click();
    await page.keyboard.down('Shift'); await (await cell(page, 'L-000016', 'category')).click(); await page.keyboard.up('Shift');
    await page.keyboard.type('作'); await page.waitForTimeout(150);
    console.log('typing on select range: focus', await page.evaluate(() => document.activeElement?.className));
    await page.keyboard.press('Escape');
    // Ctrl+Enter on date range
    await (await cell(page, 'L-000020', 'dueDate')).click();
    await page.keyboard.down('Shift'); await (await cell(page, 'L-000022', 'dueDate')).click(); await page.keyboard.up('Shift');
    await page.keyboard.type('2027-06-30'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(200);
    console.log('Ctrl+Enter date:', JSON.stringify(await vals('dueDate', ['L-000020', 'L-000021', 'L-000022'])));
    // Ctrl+Enter on number range including read-only amount column (qty..amount)
    await (await cell(page, 'L-000024', 'qty')).click();
    await page.keyboard.down('Shift'); await (await cell(page, 'L-000025', 'amount')).click(); await page.keyboard.up('Shift');
    await page.keyboard.type('7'); await page.keyboard.press('Control+Enter'); await page.waitForTimeout(200);
    console.log('Ctrl+Enter qty..amount:', JSON.stringify(await page.evaluate(() => ['L-000024', 'L-000025'].map((k) => { const r = window.__e5.rows().find((r) => r.id === k); return [r.qty, r.unitPrice]; }))));
    // Ctrl+R: qty -> unitPrice (L-000026)
    const before = await page.evaluate(() => { const r = window.__e5.rows().find((r) => r.id === 'L-000026'); return [r.qty, r.unitPrice]; });
    await (await cell(page, 'L-000026', 'qty')).click();
    await page.keyboard.down('Shift'); await (await cell(page, 'L-000026', 'unitPrice')).click(); await page.keyboard.up('Shift');
    await page.keyboard.press('Control+r'); await page.waitForTimeout(200);
    console.log('Ctrl+R qty->unitPrice', JSON.stringify(before), '->', JSON.stringify(await page.evaluate(() => { const r = window.__e5.rows().find((r) => r.id === 'L-000026'); return [r.qty, r.unitPrice]; })), 'reloaded?', await page.evaluate(() => !!window.__e5));
    // Ctrl+R on 1 column: name <- code (L-000027)
    await (await cell(page, 'L-000027', 'name')).click();
    await page.keyboard.press('Control+r'); await page.waitForTimeout(200);
    console.log('Ctrl+R single name', JSON.stringify(await page.evaluate(() => { const r = window.__e5.rows().find((r) => r.id === 'L-000027'); return [r.code, r.name]; })));
    // Shift+Space then Ctrl+C
    await (await cell(page, 'L-000028', 'name')).click();
    await page.keyboard.press('Shift+Space'); await page.waitForTimeout(100);
    console.log('Shift+Space sel', JSON.stringify(await page.evaluate(() => window.__e5.grid().getSelection())), 'row checkbox selected?', await page.evaluate(() => window.__e5.grid().getSelectedRowKeys()));
    await page.keyboard.press('Control+Space'); await page.waitForTimeout(100);
    console.log('Ctrl+Space sel', JSON.stringify(await page.evaluate(() => window.__e5.grid().getSelection())));
    await browser.close();
  }
})();
