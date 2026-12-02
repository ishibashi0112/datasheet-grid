const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  await page.getByTestId('scheme-toggle').click();
  await page.waitForTimeout(500);
  console.log(await page.evaluate(() => ({ html: document.documentElement.getAttribute('data-mantine-color-scheme'), root: document.querySelector('.ssg-root').className, toggleColor: getComputedStyle(document.querySelector('.ssg-tree-toggle')).color, cellBg: getComputedStyle(document.querySelector('.ssg-body-cell')).backgroundColor })));
  // 絞り込み中の薄い文字の色とふつうの文字の色(コントラスト)
  await page.evaluate(() => window.__app.grid().applyState({ filters: { globalText: '企画' } }));
  await page.waitForTimeout(500);
  console.log(await page.evaluate(() => { const u = document.querySelector('.ssg-body-row--tree-unmatched .ssg-cell-value'); const n = document.querySelector('.ssg-body-row:not(.ssg-body-row--tree-unmatched)[data-pane="center"] .ssg-cell-value'); return { unmatched: getComputedStyle(u).color, normal: getComputedStyle(n).color, tok: getComputedStyle(document.querySelector('.ssg-root')).getPropertyValue('--ssg-tree-unmatched-text') }; }));
  await L.shot(page, '33-toggle-dark.png');
  console.log(logs.join('\n'));
  await browser.close();
})();
