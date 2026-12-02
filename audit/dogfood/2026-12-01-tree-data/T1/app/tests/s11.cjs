const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ colorScheme: 'dark', dsf: 1 });
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  console.log('mantine scheme', await g(() => document.documentElement.getAttribute('data-mantine-color-scheme')), 'root class', await g(() => document.querySelector('.ssg-root')?.className));
  await page.locator(`.ssg-body-row[data-pane="center"][data-row-key="sales-d1-s1"] .ssg-tree-toggle`).click();
  await page.waitForTimeout(400);
  await L.clickCell(page, 'sales-d1-s1-t2', 'budget');
  await page.keyboard.type('1000');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  await L.clickCell(page, 'sales-d1-s1', 'name');
  await L.shot(page, '20-dark.png');
  // 色を測る
  const colors = await g(() => {
    const c = (sel) => { const e = document.querySelector(sel); if (!e) return null; const s = getComputedStyle(e); return { color: s.color, bg: s.backgroundColor }; };
    return {
      toggle: c('.ssg-body-row[data-pane="center"][data-row-key="sales-d1"] .ssg-tree-toggle'),
      cell: c('.ssg-body-row[data-pane="center"][data-row-key="sales-d1"] [data-ssg-col-key="manager"]'),
      agg: c('.ssg-body-row[data-pane="center"][data-row-key="sales-d1"] .ssg-tree-aggregate'),
      root: c('.ssg-root'),
    };
  });
  console.log(JSON.stringify(colors));
  await g(() => window.__app.grid().applyState({ filters: { globalText: '企画' } }));
  await page.waitForTimeout(600);
  const un = await g(() => { const e = document.querySelector('.ssg-body-row--tree-unmatched [data-ssg-col-key="manager"]'); const s = getComputedStyle(e); const bg = getComputedStyle(e).backgroundColor; return { color: s.color, bg, rowBg: getComputedStyle(e.closest('.ssg-body-row')).backgroundColor }; });
  console.log('unmatched', JSON.stringify(un));
  await L.shot(page, '21-dark-filter.png');
  // 編集中(木の列)
  await g(() => window.__app.grid().applyState({ filters: { globalText: '' } }));
  await page.waitForTimeout(500);
  await L.clickCell(page, 'sales-d1', 'name');
  await page.keyboard.press('F2');
  await page.waitForTimeout(250);
  await L.shot(page, '22-dark-editor.png');
  console.log(logs.join('\n'));
  await browser.close();
})();
