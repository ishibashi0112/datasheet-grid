// 削除の行へ ▼ で着いた後のキー操作(アクティブセルは前の所に残る)
const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open(`http://localhost:5675/?presence=off`);
  // S-00258/memo(変更)→ ▼ で S-00282(削除の行)。間は 24 行
  await page.locator('.ssg-body-cell[data-ssg-col-key="staff"]').first().click();
  const info = async (l) => console.log(l, JSON.stringify(await page.evaluate(() => ({ active: (() => { const el = document.querySelector('.ssg-body-cell[id$=active-cell]'); return el ? el.closest('[data-row-key]').getAttribute('data-row-key') + '/' + el.getAttribute('data-ssg-col-key') : '(not rendered)'; })(), barCell: [...document.querySelectorAll('.ssg-bar span, .ssg-bar div')].map((e) => e.textContent).find((t) => /^セル /.test(t)), target: document.querySelector('.ssg-body-row--change-target')?.getAttribute('data-row-key'), scrollTop: document.querySelector('.ssg-scroll-container').scrollTop, focus: document.activeElement?.className?.slice(0, 30) }))));
  for (let i = 0; i < 40; i++) { await page.evaluate(() => window.__app.grid.goToNextChange()); await page.waitForTimeout(80); if (await page.evaluate(() => !!document.querySelector('.ssg-body-row--change-target'))) break; }
  await info('at removed (via handle, focus in grid)');
  await page.evaluate(() => window.__app.grid.focus());
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(300);
  await info('after ArrowDown');
  await shot(page, 'removed-then-down');
  await browser.close();
})();
