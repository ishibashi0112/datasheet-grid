const L = require('./lib.cjs');
const hfState = (page) => page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-cell')].map((c) => {
  const k = c.getAttribute('data-ssg-header-filter-key');
  const i = c.querySelector('input.ssg-header-filter-input');
  const s = c.querySelector('.ssg-header-filter-summary');
  const op = c.querySelector('.ssg-header-filter-operator-face');
  return `${k}=${op ? '[' + op.textContent + ']' : ''}${i ? JSON.stringify(i.value) : ''}${s ? '{' + s.textContent + '}' : ''}${c.hasAttribute('data-ssg-filter-active') ? '*' : ''}`;
}).join('  '));
async function pickView(page, name) {
  await page.locator('[data-testid="view-select"]').click();
  await page.waitForTimeout(200);
  await page.getByRole('option', { name }).click();
  await page.waitForTimeout(300);
}
async function popover(page, key) {
  const c = L.cell(page, key);
  const primary = c.locator('[data-ssg-header-filter-primary]');
  await primary.click();
  if ((await primary.evaluate((e) => e.tagName)) === 'INPUT') await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(900);
  return page.locator('.ssg-filter-popover');
}
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off', init: () => localStorage.clear() });
  // 1. 条件を作る
  let pop = await popover(page, 'name');
  await pop.locator('select.ssg-filter-select').first().selectOption('startsWith');
  await pop.locator('input[aria-label="条件の値"]').first().fill('六角');
  await pop.locator('button.ssg-filter-btn-primary').click();
  await page.waitForTimeout(300);
  pop = await popover(page, 'price');
  await pop.locator('select.ssg-filter-select').first().selectOption('lt');
  await pop.locator('input[aria-label="条件の値"]').first().fill('100');
  await pop.locator('button.ssg-filter-add-cond').click();
  await pop.locator('button.ssg-filter-join-btn', { hasText: 'または' }).click();
  await pop.locator('.ssg-filter-second select.ssg-filter-select').selectOption('gt');
  await pop.locator('.ssg-filter-second input[aria-label="条件の値"]').fill('800');
  await pop.locator('button.ssg-filter-btn-primary').click();
  await page.waitForTimeout(300);
  await L.input(page, 'arrival').click();
  await page.keyboard.type('>=6/1');
  await page.keyboard.press('Enter');
  await L.input(page, 'supplier').click();
  await page.keyboard.type('やまだ');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(900);
  // 状態 = 欠品
  pop = await popover(page, 'status');
  console.log('status popover:', await pop.evaluate((d) => d.innerText.slice(0, 300)));
  await page.screenshot({ path: '../shots/11-status-popover.png' });
  await pop.locator('select').first().selectOption('欠品');
  await page.waitForTimeout(300);
  const applyBtn = pop.locator('button.ssg-filter-btn-primary');
  if (await applyBtn.count()) await applyBtn.click();
  await page.waitForTimeout(900);
  const fA = await L.filters(page);
  const cA = (await L.counts(page)).shown;
  const expA = await L.expectCount(page, "r => r.name.startsWith('六角') && r.price != null && (r.price < 100 || r.price > 800) && r.arrival != null && r.arrival >= '2026-06-01' && r.supplier === '山田製作所' && r.status === '欠品'");
  console.log('A filters', JSON.stringify(fA.columnFilters));
  console.log('A count', cA, 'expect', expA);
  const hA = await hfState(page);
  console.log('A hf:', hA);
  await page.screenshot({ path: '../shots/11a-view-a.png' });
  // 保存
  await page.locator('[data-testid="view-name"]').fill('六角の欠品');
  await page.getByRole('button', { name: '表示を保存' }).click();
  await page.waitForTimeout(200);
  console.log('saved', await page.evaluate(() => localStorage.getItem('parts-inventory-views').slice(0, 900)));
  // 2. すべて外す
  await page.getByRole('button', { name: '条件をすべて外す' }).click();
  await page.waitForTimeout(900);
  console.log('cleared hf:', await hfState(page), (await L.counts(page)).shown);
  // 3. 呼び出す
  await pickView(page, '六角の欠品');
  console.log('B filters same?', JSON.stringify((await L.filters(page)).columnFilters) === JSON.stringify(fA.columnFilters), (await L.counts(page)).shown);
  const hB = await hfState(page);
  console.log('B hf same?', hB === hA, hB);
  // 4. 打ちかけのまま呼び出す
  await page.getByRole('button', { name: '条件をすべて外す' }).click();
  await page.waitForTimeout(900);
  await L.input(page, 'name').click();
  await page.keyboard.type('ナット', { delay: 20 });
  await pickView(page, '六角の欠品');
  console.log('C right after pick:', await hfState(page), JSON.stringify((await L.filters(page)).columnFilters.name));
  await page.waitForTimeout(800);
  console.log('C later:', await hfState(page), JSON.stringify((await L.filters(page)).columnFilters.name), (await L.counts(page)).shown);
  // 5. 打ちかけ(数の欄)を残したまま、キーボードで呼び出せないので applyState を直接
  await page.getByRole('button', { name: '条件をすべて外す' }).click();
  await page.waitForTimeout(900);
  await L.input(page, 'stock').click();
  await page.keyboard.type('>10', { delay: 20 });
  await page.evaluate(() => window.__grid.applyState(JSON.parse(localStorage.getItem('parts-inventory-views'))['六角の欠品']));
  console.log('D right after applyState (focus kept in stock):', await hfState(page), JSON.stringify((await L.filters(page)).columnFilters.stock));
  await page.waitForTimeout(800);
  console.log('D later:', await hfState(page), JSON.stringify((await L.filters(page)).columnFilters), (await L.counts(page)).shown);
  console.log('log len', await L.logLen(page));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
