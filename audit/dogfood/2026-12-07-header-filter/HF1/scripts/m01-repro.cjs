// 最小再現: (1) 条件のボタンと打った演算子の食い違い (2) 0 行で欄に戻れない (3) 打ちかけが applyState を上書き
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:5771/';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  const logs = []; page.on('console', m => logs.push(m.type() + ': ' + m.text())); page.on('pageerror', e => logs.push('pageerror: ' + e.message));
  const go = async () => { await page.goto(BASE + 'min.html'); await page.waitForFunction(() => window.__grid); await page.waitForTimeout(300); };
  const inp = (k) => page.locator(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"] input.ssg-header-filter-input`);
  const sel = (k) => page.locator(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"] select.ssg-header-filter-operator-select`);
  const face = (k) => page.locator(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"] .ssg-header-filter-operator-face`).textContent();
  const st = async (k) => JSON.stringify(await page.evaluate((k) => window.__grid.getState().filters.columnFilters[k] ?? null, k));
  const shown = () => page.evaluate(() => window.__grid.getRowCounts().shown);
  const count = (src) => page.evaluate((s) => window.__rows.filter(new Function('r', 'return ' + s)).length, src);
  const focus = () => page.evaluate(() => { const a = document.activeElement; return a.tagName + ':' + (a.getAttribute('aria-label') || a.className) + ' active=' + JSON.stringify(window.__grid.getActiveCell()); });

  // (1)
  await go();
  await inp('stock').click();
  await page.keyboard.type('>1000');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  console.log('(1) 打った >1000 + Enter: face', await face('stock'), 'state', await st('stock'), 'shown', await shown(), '(>1000 は', await count('r.stock > 1000'), ')');
  await sel('stock').selectOption('lte');
  await page.waitForTimeout(900);
  console.log('(1) ボタンを ≤ に: face', await face('stock'), 'field', await inp('stock').inputValue(), 'state', await st('stock'), 'shown', await shown(), '(≤1000 は', await count('r.stock <= 1000'), ')');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  console.log('(1) 続けて Enter: face', await face('stock'), 'state', await st('stock'), 'shown', await shown());
  await page.mouse.click(450, 580);
  await page.waitForTimeout(500);
  console.log('(1) 欄を離れる: face', await face('stock'), 'field', await inp('stock').inputValue(), 'state', await st('stock'));
  await page.screenshot({ path: '../shots/m01-op.png' });
  // 日付
  await go();
  await sel('arrival').selectOption('range');
  await inp('arrival').click();
  await page.keyboard.type('3/1..6/30');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  await sel('arrival').selectOption('onOrBefore');
  await page.waitForTimeout(900);
  console.log('(1b) 日付 範囲 → ボタン ≤: face', await face('arrival'), 'field', await inp('arrival').inputValue(), 'state', await st('arrival'), 'shown', await shown());

  // (2)
  await go();
  await inp('name').click();
  await page.keyboard.type('zzz');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  console.log('(2) 0 行:', await shown());
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(200);
  console.log('(2) ↓:', await focus());
  for (const k of ['ArrowUp', 'Home', 'Control+Home', 'Alt+ArrowDown', 'Escape', 'Tab']) {
    await page.keyboard.press(k); await page.waitForTimeout(200);
    console.log('(2)', k, ':', await focus());
  }
  await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(200);
  console.log('(2) Shift+Tab:', await focus());

  // (3)
  await go();
  await inp('arrival').click();
  await page.keyboard.type('>=1/1');
  await page.evaluate(() => window.__grid.applyState({ filters: { globalText: '', columnFilters: { arrival: { kind: 'dateSet', condition: { mode: 'onOrAfter', value: '2026-06-01' }, set: null } } } }));
  await page.waitForTimeout(60);
  console.log('(3) applyState 直後:', await st('arrival'), 'field', await inp('arrival').inputValue());
  await page.waitForTimeout(900);
  console.log('(3) 900ms 後:', await st('arrival'), 'field', await inp('arrival').inputValue(), 'shown', await shown());
  console.log(logs);
  await browser.close();
})();
