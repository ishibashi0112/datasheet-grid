const { open, click, rclick, menuItems, closeMenu, activeInfo, cellBox } = require('./lib.cjs');
const dlgOpen = (page) => page.evaluate(() => !!document.querySelector('[role=dialog].ssg-note-editor'));
(async () => {
  const log = (...a) => console.log(...a);
  {
    const { browser, page, logs } = await open('rows=2000&failRate=0');
    // 長い値
    await page.evaluate(() => window.__mn3.grid().setCellValues([{ rowKey: 'T000002', columnKey: 'memo', value: '長い摘要'.repeat(60) }]));
    await page.waitForTimeout(300);
    await rclick(page, 'T000002', 'memo');
    const m = await menuItems(page);
    const box = await page.evaluate(() => document.querySelector('[role=menu]').getBoundingClientRect().toJSON());
    log('long value filter item:', m.items.find((t) => t.includes('絞り込む')).length, 'chars; menu box', JSON.stringify(box));
    await page.screenshot({ path: 'shots/menu-long-value.png' });
    await closeMenu(page);
    // 1,001 行の範囲 → 挿入は押せない
    await page.evaluate(() => window.__mn3.grid().selectRange({ start: { row: 0, col: 3 }, end: { row: 1000, col: 3 } }));
    await page.waitForTimeout(200);
    await rclick(page, 'T000005', 'memo');
    log('1001-row range menu:', JSON.stringify((await menuItems(page)).items.slice(4, 8)));
    await closeMenu(page);
    await page.evaluate(() => window.__mn3.grid().selectRange({ start: { row: 0, col: 3 }, end: { row: 999, col: 3 } }));
    await rclick(page, 'T000005', 'memo');
    log('1000-row range menu:', JSON.stringify((await menuItems(page)).items.slice(4, 8)));
    const before = await page.evaluate(() => window.__mn3.rows().length);
    await page.getByRole('menuitem', { name: '下に 1,000 行を挿入' }).or(page.getByRole('menuitem', { name: '下に 1000 行を挿入' })).click();
    await page.waitForTimeout(800);
    const after = await page.evaluate(() => ({ n: window.__mn3.rows().length, idx: window.__mn3.rows().findIndex((r) => r.id.startsWith('N')), active: window.__mn3.grid().getActiveCell() }));
    log('insert 1000 below:', before, '->', JSON.stringify(after));
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(500);
    // 列の選択(見出しを押す)→ 行の挿入は右クリックした行だけ
    const hb = await page.evaluate(() => { const h = [...document.querySelectorAll('[role=columnheader]')].find((e) => e.textContent.includes('担当')); return h.getBoundingClientRect().toJSON(); });
    await page.mouse.click(hb.x + 20, hb.y + hb.height / 2);
    await page.waitForTimeout(200);
    log('col selection:', JSON.stringify(await page.evaluate(() => window.__mn3.grid().getSelection())));
    await rclick(page, 'T000006', 'person');
    log('menu with column selected (inside):', JSON.stringify((await menuItems(page)).items));
    const ids0 = await page.evaluate(() => window.__mn3.rows().map((r) => r.id));
    await page.getByRole('menuitem', { name: '行を削除' }).click();
    await page.waitForTimeout(400);
    const ids1 = await page.evaluate(() => window.__mn3.rows().map((r) => r.id));
    log('delete with column selected removed:', JSON.stringify(ids0.filter((k) => !ids1.includes(k))));
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(400);
    // 列の選択で 内容を消す(範囲の中)→ 列ぜんぶ?
    await page.mouse.click(hb.x + 20, hb.y + hb.height / 2);
    await rclick(page, 'T000006', 'person');
    await page.getByRole('menuitem', { name: '内容を消す' }).click();
    await page.waitForTimeout(600);
    log('clear with column selected: empty persons =', await page.evaluate(() => window.__mn3.rows().filter((r) => !r.person).length));
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(400);
    // アクティブセルなしで Shift+F10
    log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
    await browser.close();
  }
  {
    // 入力行・グループ行・ツリー・結合でのメモ
    const o = await open('rows=2000&failRate=0&newRow=1');
    await o.page.evaluate(() => window.__mn3.grid().focusNewRow());
    await o.page.waitForTimeout(300);
    await o.page.keyboard.press('Shift+F2');
    await o.page.waitForTimeout(300);
    log('Shift+F2 on entry row opens?', await dlgOpen(o.page), 'openCellNote on entry row =', await o.page.evaluate(() => window.__mn3.grid().openCellNote()));
    await o.page.keyboard.press('Shift+F10');
    await o.page.waitForTimeout(300);
    log('Shift+F10 on entry row:', JSON.stringify(await menuItems(o.page)));
    await closeMenu(o.page);
    // 入力行に打ってから(下書き)右クリック
    await o.page.keyboard.type('下書き');
    await o.page.keyboard.press('Tab');
    await o.page.waitForTimeout(200);
    const draftKey = await o.page.evaluate(() => document.querySelector('.ssg-body-row--new')?.getAttribute('data-row-key'));
    log('draft row key', draftKey, 'rows', await o.page.evaluate(() => window.__mn3.rows().length));
    await o.browser.close();
  }
  {
    const o = await open('rows=2000&failRate=0&span=1');
    // 結合した部門のセル(T000001〜T000010)の T000005 の位置でメモ
    const b = await cellBox(o.page, 'T000001', 'dept');
    await o.page.mouse.click(b.x + b.width / 2, b.y + 36 * 4 + 18);
    await o.page.waitForTimeout(200);
    log('active after clicking spanned dept at row5', JSON.stringify(await o.page.evaluate(() => window.__mn3.grid().getActiveCell())));
    await o.page.keyboard.press('Shift+F2');
    await o.page.waitForTimeout(300);
    await o.page.keyboard.type('結合のメモ');
    await o.page.keyboard.press('Control+Enter');
    await o.page.waitForTimeout(300);
    log('span note change', JSON.stringify(await o.page.evaluate(() => window.__mn3.noteChanges.slice(-1)[0]?.change)));
    // 範囲の中の結合セル以外から右クリックで「メモを追加」
    await o.page.mouse.click(b.x + b.width / 2, b.y + 36 * 7 + 18, { button: 'right' });
    await o.page.waitForTimeout(300);
    log('menu on spanned dept (note item):', JSON.stringify((await menuItems(o.page)).items.filter((t) => t.includes('メモ'))));
    await closeMenu(o.page);
    await o.browser.close();
  }
  {
    const o = await open('rows=2000&failRate=0&rowGroup=1');
    // グループ行を選んで Shift+F2
    await o.page.evaluate(() => window.__mn3.grid().selectCell(0, 1));
    await o.page.evaluate(() => window.__mn3.grid().focus());
    await o.page.keyboard.press('Shift+F2');
    await o.page.waitForTimeout(300);
    log('Shift+F2 on group row opens?', await dlgOpen(o.page));
    await o.page.keyboard.press('Shift+F10');
    await o.page.waitForTimeout(300);
    log('Shift+F10 on group row:', JSON.stringify(await menuItems(o.page)));
    await closeMenu(o.page);
    await o.browser.close();
  }
})();
