const L = require('./lib.cjs');
const pop = (page) => page.locator('.ssg-filter-popover');
const chipTexts = (page) => page.evaluate(() => [...document.querySelectorAll('.ssg-filter-chip-label')].map((c) => c.textContent.trim()));
const hfText = (page, k) => page.evaluate((k) => { const c = document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"]`); const s = c.querySelector('.ssg-header-filter-summary'); const i = c.querySelector('input'); return s ? 'SUMMARY:' + s.textContent : 'INPUT:' + (i ? i.value : '?') + ' face:' + (c.querySelector('.ssg-header-filter-operator-face')?.textContent ?? '-'); }, k);
async function openPop(page, k) {
  const c = L.cell(page, k);
  if (await c.locator('input.ssg-header-filter-input').count()) { await c.locator('input.ssg-header-filter-input').click(); await page.keyboard.press('Alt+ArrowDown'); }
  else { await c.locator('.ssg-header-filter-summary').first().click(); }
  await page.waitForTimeout(500);
}
async function closePop(page) { await pop(page).locator('button.ssg-filter-btn-primary').click(); await L.settle(page, 400); }
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  // 品名: で始まる 六角 または で終わる M5
  await openPop(page, 'name');
  let p = pop(page);
  await p.locator('select.ssg-filter-select').first().selectOption('startsWith');
  await p.locator('input[aria-label="条件の値"]').first().fill('六角');
  await p.locator('button.ssg-filter-add-cond').click();
  await p.locator('button.ssg-filter-join-btn', { hasText: 'または' }).click();
  await p.locator('.ssg-filter-second select.ssg-filter-select').selectOption('endsWith');
  await p.locator('.ssg-filter-second input[aria-label="条件の値"]').fill('m5');
  await page.waitForTimeout(400);
  await page.screenshot({ path: '../shots/v04-name-2cond.png' });
  await closePop(page);
  console.log('name', JSON.stringify((await L.filters(page)).columnFilters.name), (await L.counts(page)).shown, 'exp', await L.expectCount(page, "r => r.name.startsWith('六角') || r.name.toLowerCase().endsWith('m5')"), await hfText(page, 'name'), await chipTexts(page));
  // 品名: 2 つ目を消して で始まる だけ → 欄は(operators: false)要約のはず
  await openPop(page, 'name');
  await pop(page).locator('button.ssg-filter-second-remove').click();
  await closePop(page);
  console.log('name startsWith only', JSON.stringify((await L.filters(page)).columnFilters.name), (await L.counts(page)).shown, await hfText(page, 'name'));
  // 要約の × で外す
  await L.cell(page, 'name').locator('.ssg-header-filter-clear').click();
  await L.settle(page, 400);
  console.log('name cleared', JSON.stringify((await L.filters(page)).columnFilters.name ?? null), (await L.counts(page)).shown, await hfText(page, 'name'), JSON.stringify(await L.activeInfo(page)));
  // 在庫(number): 空白 または =0
  await openPop(page, 'stock');
  p = pop(page);
  console.log('stock popover', await p.evaluate((d) => [...d.querySelectorAll('select,input,button')].filter(e => e.offsetParent).map(e => `${e.tagName}.${e.className.split(' ')[0]} ${e.getAttribute('aria-label')||''} ${e.tagName==='SELECT'?'['+[...e.options].map(o=>o.value).join(',')+']':''}`)));
  await p.locator('select.ssg-filter-select').first().selectOption('blank');
  await p.locator('button.ssg-filter-add-cond').click();
  await p.locator('button.ssg-filter-join-btn', { hasText: 'または' }).click();
  await p.locator('.ssg-filter-second select.ssg-filter-select').selectOption('eq');
  await p.locator('.ssg-filter-second input[aria-label="条件の値"]').fill('0');
  await page.waitForTimeout(400);
  await page.screenshot({ path: '../shots/v04-stock-2cond.png' });
  await closePop(page);
  console.log('stock', JSON.stringify((await L.filters(page)).columnFilters.stock), (await L.counts(page)).shown, 'exp', await L.expectCount(page, 'r => r.stock == null || r.stock === 0'), await hfText(page, 'stock'), await chipTexts(page));
  // 入荷日: プリセット 今月
  await openPop(page, 'arrival');
  p = pop(page);
  const presets = await p.evaluate((d) => [...d.querySelectorAll('button')].filter(e => e.offsetParent).map(e => e.className.split(' ')[0] + ':' + e.textContent.trim()));
  console.log('arrival buttons', presets);
  await p.locator('button', { hasText: '今月' }).first().click();
  await page.waitForTimeout(300);
  await closePop(page);
  console.log('arrival 今月', JSON.stringify((await L.filters(page)).columnFilters.arrival), (await L.counts(page)).shown, 'exp', await L.expectCount(page, "r => (r.stock == null || r.stock === 0) && r.arrival != null && r.arrival.startsWith('2026-12')"), await hfText(page, 'arrival'), await chipTexts(page));
  await page.screenshot({ path: '../shots/v04-summaries.png', clip: { x: 0, y: 120, width: 1440, height: 240 } });
  // ツールパネル
  await page.getByRole('button', { name: 'フィルター管理', exact: true }).click();
  await page.waitForTimeout(800);
  const tp = await page.evaluate(() => { const d = document.querySelector('.ssg-tool-panel, [class*="tool-panel"]'); return d ? d.innerText.slice(0, 900) : null; });
  console.log('toolpanel', tp);
  await page.screenshot({ path: '../shots/v04-toolpanel.png' });
  await browser.close();
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
})();
