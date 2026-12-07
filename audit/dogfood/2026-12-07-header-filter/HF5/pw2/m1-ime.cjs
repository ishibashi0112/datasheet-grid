// 最小再現: 欄に打って ↓ で表へ戻った後の日本語(IME)が、表ではなく欄へ入る
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const BASE = process.env.BASE || 'http://localhost:5775/';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const logs = []; page.on('console', (m) => logs.push(m.type() + ' ' + m.text().split('\n')[0])); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.goto(BASE + 'min.html?case=ime');
  await page.waitForFunction(() => window.__grid && document.querySelector('.ssg-header-filter-input'));
  const cdp = await page.context().newCDPSession(page);
  const name = page.locator('[data-ssg-header-filter-key="name"] .ssg-header-filter-input');
  await name.click();
  await page.keyboard.type('佐藤');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await page.keyboard.press('ArrowDown');           // 表の 1 行目の「担当」へ
  await page.waitForTimeout(200);
  const before = await page.evaluate(() => ({ focus: document.activeElement.className, active: window.__grid.getActiveCell(), shown: window.__grid.getRowCounts().shown }));
  // 日本語の変換 → 確定(すずき → 鈴木)
  for (const t of ['す', 'すず', 'すずき']) await cdp.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length });
  await cdp.send('Input.insertText', { text: '鈴木' });
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => ({ focus: document.activeElement.className, field: document.querySelector('[data-ssg-header-filter-key="name"] .ssg-header-filter-input').value, filters: window.__grid.getState().filters.columnFilters, shown: window.__grid.getRowCounts().shown, editor: document.querySelector('.ssg-cell-editor-input')?.value ?? null, cell: window.__grid.getRowKey(0) }));
  console.log('↓ の後:', JSON.stringify(before));
  console.log('IME の後:', JSON.stringify(after));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
