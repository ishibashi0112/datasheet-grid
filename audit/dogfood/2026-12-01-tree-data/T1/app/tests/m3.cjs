const { openStatic } = require('./static.cjs');
(async () => {
  for (const [app, mode, dist] of [['mini', 'tree', 'dist-dev'], ['mini', 'tree', 'dist'], ['mini', 'group', 'dist-dev'], ['cmp', 'group', 'dist-dev']]) {
    const { browser, page, logs } = await openStatic(app, dist, `?mode=${mode}`);
    const g = (fn, ...a) => page.evaluate(fn, ...a);
    const html = await g(() => document.querySelector('.ssg-body-row[data-pane="center"]')?.outerHTML.slice(0, 300));
    // 営業部第2課の予算を直しかけて、営業部(tree)/営業部のグループ(group)の印を押す
    await page.locator('.ssg-body-row[data-pane="center"][data-row-key="d0-s1"] [data-ssg-col-key="budget"]').click();
    await page.keyboard.type('555');
    await page.waitForTimeout(150);
    const toggleSel = mode === 'tree' ? '.ssg-body-row[data-pane="center"][data-row-key="d0"] .ssg-tree-toggle' : '.ssg-group-toggle, [class*="group-toggle"], .ssg-group-row button';
    const t = page.locator(toggleSel).first();
    const before = await g(() => document.querySelectorAll('.ssg-body-row[data-pane="center"]').length);
    await t.click();
    await page.waitForTimeout(500);
    const after1 = await g(() => document.querySelectorAll('.ssg-body-row[data-pane="center"]').length);
    const val = await g(() => window.__app.rows().find((r) => r.id === 'd0-s1').budget);
    await t.click();
    await page.waitForTimeout(500);
    const after2 = await g(() => document.querySelectorAll('.ssg-body-row[data-pane="center"]').length);
    console.log(app, mode, dist, `行数 ${before} → 1 回目の押下 ${after1}(値 ${val}) → 2 回目 ${after2}`);
    if (logs.length) console.log('  ', logs.join('\n   '));
    await browser.close();
  }
})();
