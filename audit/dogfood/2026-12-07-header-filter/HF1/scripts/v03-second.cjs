const L = require('./lib.cjs');
const pop = (page) => page.locator('.ssg-filter-popover');
const chips = (page) => page.evaluate(() => [...document.querySelectorAll('.ssg-filter-chip-bar .ssg-filter-chip, [class*="filter-chip"]')].filter(e => e.children.length >= 0).map((c) => c.className.split(' ')[0] + ':' + c.textContent.trim()).filter((t, i, a) => a.indexOf(t) === i).slice(0, 12));
const hfText = (page, k) => page.evaluate((k) => { const c = document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"]`); const s = c.querySelector('.ssg-header-filter-summary'); const i = c.querySelector('input'); return s ? 'SUMMARY:' + s.textContent : 'INPUT:' + (i ? i.value : '?') + ' face:' + (c.querySelector('.ssg-header-filter-operator-face')?.textContent ?? '-'); }, k);
async function openPop(page, k) {
  const c = L.cell(page, k);
  if (await c.locator('input.ssg-header-filter-input').count()) { await c.locator('input.ssg-header-filter-input').click(); await page.keyboard.press('Alt+ArrowDown'); }
  else { await c.locator('.ssg-header-filter-summary').click(); }
  await page.waitForTimeout(500);
}
async function closePop(page) { await pop(page).locator('button.ssg-filter-btn-primary').click(); await L.settle(page, 400); }
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  // 1 単価: < 1000 かつ >= 500
  await openPop(page, 'price');
  let p = pop(page);
  await p.locator('select.ssg-filter-select').first().selectOption('lt');
  await p.locator('input[aria-label="条件の値"]').first().fill('1000');
  await p.locator('button.ssg-filter-add-cond').click();
  await p.locator('.ssg-filter-second select.ssg-filter-select').selectOption('gte');
  await p.locator('.ssg-filter-second input[aria-label="条件の値"]').fill('500');
  await page.screenshot({ path: '../shots/v03-price-and.png' });
  await closePop(page);
  console.log('1 AND', JSON.stringify((await L.filters(page)).columnFilters.price), (await L.counts(page)).shown, 'exp', await L.expectCount(page, 'r => r.price != null && r.price < 1000 && r.price >= 500'), await hfText(page, 'price'), await chips(page));
  // 2 1 つ目を空にする
  await openPop(page, 'price');
  p = pop(page);
  await p.locator('input[aria-label="条件の値"]').first().fill('');
  await page.waitForTimeout(300);
  await page.screenshot({ path: '../shots/v03-price-first-empty.png' });
  await closePop(page);
  console.log('2 first emptied', JSON.stringify((await L.filters(page)).columnFilters.price), (await L.counts(page)).shown, 'exp', await L.expectCount(page, 'r => r.price != null && r.price >= 500'), await hfText(page, 'price'));
  // reopen to see form
  await openPop(page, 'price');
  console.log('2b reopen', await pop(page).locator('select.ssg-filter-select').first().inputValue(), await pop(page).locator('input[aria-label="条件の値"]').first().inputValue(), 'second?', await pop(page).locator('.ssg-filter-second').count());
  await closePop(page);
  // 3 品名(text): で始まる 六角 または で終わる M5
  await openPop(page, 'name');
  p = pop(page);
  const html = await p.evaluate((d) => [...d.querySelectorAll('select,input,button')].filter(e => e.offsetParent).map(e => `${e.tagName}.${e.className.split(' ')[0]} ${e.getAttribute('aria-label')||''} ${e.tagName==='SELECT'?'['+[...e.options].map(o=>o.value).join(',')+']':''}`));
  console.log('name popover', html);
  await page.screenshot({ path: '../shots/v03-name-popover.png' });
  await browser.close();
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
})();
