// アクティブセル: 隠れた行の変更を元に戻したとき
const { openStatic } = require('./static.cjs');
const L = require('./lib.cjs');
(async () => {
  for (const [app, mode] of [['mini', 'tree'], ['mini', 'group'], ['cmp', 'group'], ['mini', 'flat'], ['cmp', 'flat']]) {
    const { browser, page, logs } = await openStatic(app, 'dist-dev', `?mode=${mode}`);
    const g = (fn, ...a) => page.evaluate(fn, ...a);
    // 開発部第3課(d1-s2)の予算を直す
    const cell = page.locator('.ssg-body-row[data-pane="center"][data-row-key="d1-s2"] [data-ssg-col-key="budget"]');
    await cell.click();
    await page.keyboard.type('999');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    const viewBefore = await g(() => window.__app.grid().getViewRowIndex('d1-s2'));
    // 隠す: tree は親 d1 を閉じる、group はグループを閉じる、flat は絞り込み
    if (mode === 'tree') await g(() => window.__app.grid().setTreeRowOpen('d1', false));
    if (mode === 'group') await g(() => { const gr = window.__app.grid(); const grp = gr.getGroupRows().find((x) => String(x.value ?? x.key).includes('開発部')); gr.setGroupCollapsed(grp.groupKey ?? grp.key, true); });
    if (mode === 'flat') await g(() => window.__app.grid().applyState({ filters: { globalText: '営業部' } }));
    await page.waitForTimeout(400);
    // 一度別のセルを押してから(実際の流れ)
    await page.locator('.ssg-body-row[data-pane="center"] [data-ssg-col-key="manager"]').first().click();
    await page.keyboard.press('Control+Z');
    await page.waitForTimeout(400);
    const r = await g(() => { const gr = window.__app.grid(); const ac = gr.getActiveCell(); const el = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${ac?.row}"]`); return { ac, key: el?.getAttribute('data-row-key'), val: window.__app.rows().find((x) => x.id === 'd1-s2').budget }; });
    console.log(app, mode, '編集時の位置', viewBefore, '→ Ctrl+Z の後', JSON.stringify(r));
    if (logs.length) console.log('  ', logs.join('\n   '));
    await browser.close();
  }
})();
