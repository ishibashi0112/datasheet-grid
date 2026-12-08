const { open, click, rclick, menuItems, closeMenu } = require('./lib.cjs');
const log = (...a) => console.log(...a);
const row = (page, k) => page.evaluate((k) => window.__mn3.rows().find((r) => r.id === k), k);
(async () => {
  {
    const { browser, page, logs } = await open('rows=2000&failRate=0');
    // 1) 編集中に別の行を右クリック → 行を削除
    await click(page, 'T000005', 'memo');
    await page.keyboard.type('abc'); await page.keyboard.type('編集中の文');
    await page.waitForTimeout(400);
    log('editor value', await page.evaluate(() => document.querySelector('.ssg-cell-editor-input')?.value));
    log('editor open?', await page.evaluate(() => !!document.querySelector('.ssg-cell-editor-input, .ssg-cell-editor textarea, .ssg-cell-editor input')));
    await rclick(page, 'T000003', 'memo');
    const m = await menuItems(page);
    log('menu while editing:', m.items ? m.items.length + ' items' : JSON.stringify(m));
    log('editor still open?', await page.evaluate(() => !!document.querySelector('.ssg-cell-editor-input')), 'T000005.memo =', (await row(page, 'T000005')).memo);
    if (m.items) await page.getByRole('menuitem', { name: '行を削除' }).click();
    await page.waitForTimeout(500);
    log('after delete: T000003 exists?', !!(await row(page, 'T000003')), 'T000005.memo =', (await row(page, 'T000005')).memo, 'T000006.memo =', (await row(page, 'T000006')).memo, 'T000004.memo=', (await row(page, 'T000004')).memo);
    // 2) 編集中に別の行を右クリック → 上に行を挿入
    await click(page, 'T000010', 'memo');
    await page.keyboard.type('xyz'); await page.keyboard.type('挿入前に打った文');
    await page.waitForTimeout(400);
    log('editor value 2', await page.evaluate(() => document.querySelector('.ssg-cell-editor-input')?.value));
    await rclick(page, 'T000008', 'memo');
    await page.getByRole('menuitem', { name: '上に行を挿入' }).click();
    await page.waitForTimeout(500);
    const ids = await page.evaluate(() => window.__mn3.rows().slice(5, 12).map((r) => r.id + ':' + r.memo));
    log('after insert while editing:', JSON.stringify(ids));
    // 3) 編集中に Shift+F10 は? (エディタの中なのでブラウザのメニュー)
    // 4) メモの画面を開いたまま別のセルを右クリック → メニュー → メモはどうなる?
    await click(page, 'T000012', 'memo');
    await page.keyboard.press('Shift+F2');
    await page.waitForTimeout(300);
    await page.keyboard.type('メモを書きかけ');
    await rclick(page, 'T000014', 'memo');
    log('note dialog open after right-click elsewhere?', await page.evaluate(() => !!document.querySelector('[role=dialog]')), 'menu?', await page.evaluate(() => !!document.querySelector('[role=menu]')));
    log('note change', JSON.stringify(await page.evaluate(() => window.__mn3.noteChanges.slice(-1)[0]?.change)));
    await closeMenu(page);
    console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
    await browser.close();
  }
  {
    const { browser, page } = await open('rows=2000&failRate=0&newRow=1');
    await page.evaluate(() => window.__mn3.grid().focusNewRow());
    await page.waitForTimeout(200);
    await page.keyboard.type('d'); await page.keyboard.type('下書きの摘要');
    await page.waitForTimeout(400);
    const st = async (label) => log(label, JSON.stringify(await page.evaluate(() => ({ n: window.__mn3.rows().length, last: window.__mn3.rows().slice(-1)[0].id + ':' + window.__mn3.rows().slice(-1)[0].memo, entry: [...document.querySelectorAll('.ssg-body-row--new')].map((e) => e.textContent).join('|'), editor: document.querySelector('.ssg-cell-editor-input')?.value, active: window.__mn3.grid().getActiveCell() }))));
    await st('draft typed:');
    await rclick(page, 'T001999', 'memo');
    await st('after right-click other row (menu open):');
    await page.getByRole('menuitem', { name: '行を削除' }).click();
    await page.waitForTimeout(500);
    await st('after delete T001999:');
    await browser.close();
  }
})();
