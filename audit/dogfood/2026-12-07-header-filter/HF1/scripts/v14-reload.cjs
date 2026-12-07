const L = require('./lib.cjs');
const { chromium } = require('playwright');
const hfState = (page) => page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-cell')].map((c) => {
  const k = c.getAttribute('data-ssg-header-filter-key'); const i = c.querySelector('input.ssg-header-filter-input'); const s = c.querySelector('.ssg-header-filter-summary'); const op = c.querySelector('.ssg-header-filter-operator-face');
  return `${k}=${op ? '[' + op.textContent + ']' : ''}${i ? JSON.stringify(i.value) : ''}${s ? '{' + s.textContent + '}' : ''}${c.hasAttribute('data-ssg-filter-active') ? '*' : ''}`; }).join('  '));
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const logs = []; page.on('console', m => logs.push(m.type() + ' ' + m.text())); page.on('pageerror', e => logs.push('pageerror ' + e.message));
  await page.goto(L.BASE);
  await page.waitForFunction(() => window.__grid && window.__grid.getRowCounts().total > 0);
  await page.evaluate(() => localStorage.clear());
  // 条件: code で始まる(条件ボタン)、stock 空白 または 0、arrival 今月、price 範囲 + 2 つ目
  const sel = (k) => L.cell(page, k).locator('select.ssg-header-filter-operator-select');
  await sel('code').selectOption('startsWith');
  await L.input(page, 'code').click(); await page.keyboard.type('EL-'); await page.keyboard.press('Enter');
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { ...window.__grid.getState().filters.columnFilters,
    stock: { kind: 'number', raw: '', parsed: { mode: 'blank' }, second: { join: 'or', condition: { mode: 'comparison', operator: '=', value: 0 } } },
    name: { kind: 'text', value: 'センサー', mode: 'contains', second: { join: 'and', condition: { mode: 'endsWith', value: 'M12' } } } } } }));
  await L.settle(page);
  const s1 = await page.evaluate(() => JSON.stringify(window.__grid.getState().filters));
  const n1 = (await L.counts(page)).shown;
  const h1 = await hfState(page);
  console.log('before', n1, s1, '\n ', h1);
  await page.locator('[data-testid="view-name"]').fill('電装センサー');
  await page.getByRole('button', { name: '表示を保存' }).click();
  await page.reload();
  await page.waitForFunction(() => window.__grid && window.__grid.getRowCounts().total > 0);
  await page.waitForTimeout(300);
  await page.locator('[data-testid="view-select"]').click();
  await page.getByRole('option', { name: '電装センサー' }).click();
  await L.settle(page);
  const s2 = await page.evaluate(() => JSON.stringify(window.__grid.getState().filters));
  console.log('after reload', (await L.counts(page)).shown, s2 === s1, '\n ', await hfState(page), (await hfState(page)) === h1);
  console.log('exp', await L.expectCount(page, "r => r.code.toLowerCase().startsWith('el-') && (r.stock == null || r.stock === 0) && r.name.includes('センサー') && r.name.toLowerCase().endsWith('m12')"));
  await page.screenshot({ path: '../shots/v14-reloaded-view.png', clip: { x: 0, y: 120, width: 1440, height: 260 } });
  console.log(logs);
  await browser.close();
})();
