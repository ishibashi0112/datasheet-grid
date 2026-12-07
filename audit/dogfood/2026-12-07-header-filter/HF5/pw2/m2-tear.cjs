// 最小再現: 2 つ目の条件の要約にフォーカスがあるときに × を押すと、開発時に EFFECT_RELAY_TEAR(Solid)
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const BASE = process.env.BASE || 'http://localhost:5775/';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const logs = []; page.on('console', (m) => logs.push(m.type() + ' ' + m.text().split('\n').slice(0, 2).join(' ⏎ ').slice(0, 400)));
  await page.goto(BASE + 'min.html?case=tear');
  await page.waitForFunction(() => window.__grid && document.querySelector('.ssg-header-filter-input'));
  const mark = (m) => page.evaluate((m) => console.log('MARK ' + m), m);
  for (let i = 0; i < 4; i++) {
    await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { qty: { kind: 'numberSet', condition: { mode: 'comparison', operator: '<', value: 3 }, set: null, second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 20 } } } } } }));
    await page.waitForTimeout(300);
    await page.locator('[data-ssg-header-filter-key="qty"] .ssg-header-filter-summary').focus();
    await page.locator('[data-ssg-header-filter-key="qty"] .ssg-header-filter-clear').click();
    await page.waitForTimeout(300);
    await mark(`${i + 1} 回目: 要約にフォーカスがある状態で × → filters=${JSON.stringify(await page.evaluate(() => window.__grid.getState().filters.columnFilters))}`);
  }
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
