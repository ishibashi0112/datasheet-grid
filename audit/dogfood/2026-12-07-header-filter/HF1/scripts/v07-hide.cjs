const L = require('./lib.cjs');
const hf = (page) => page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-cell')].map((c) => c.getAttribute('data-ssg-header-filter-key') + '=' + (c.querySelector('input')?.value ?? c.querySelector('.ssg-header-filter-summary')?.textContent ?? '')).join(' '));
(async () => {
  const { browser, page, logs } = await L.open({ query: '?motion=off' });
  await L.input(page, 'stock').click();
  await page.keyboard.type('>=4000'); await page.keyboard.press('Enter');
  await L.settle(page);
  const n0 = (await L.counts(page)).shown;
  await page.evaluate(() => { const s = window.__grid.getState(); window.__grid.applyState({ columns: s.columns.map(c => c.key === 'stock' ? { ...c, visible: false } : c) }); });
  await L.settle(page);
  console.log('hidden stock', n0, '->', (await L.counts(page)).shown, await hf(page), JSON.stringify((await L.filters(page)).columnFilters));
  await page.evaluate(() => { const s = window.__grid.getState(); window.__grid.applyState({ columns: s.columns.map(c => c.key === 'stock' ? { ...c, visible: true } : c) }); });
  await L.settle(page);
  console.log('shown stock', (await L.counts(page)).shown, await hf(page));
  // 欄に打ちかけのまま列を隠す
  await L.input(page, 'arrival').click();
  await page.keyboard.type('>=6/1');
  await page.evaluate(() => { const s = window.__grid.getState(); window.__grid.applyState({ columns: s.columns.map(c => c.key === 'arrival' ? { ...c, visible: false } : c) }); });
  await page.waitForTimeout(80);
  console.log('hide while typing: focus', JSON.stringify(await L.activeInfo(page)));
  await L.settle(page);
  console.log('after', JSON.stringify((await L.filters(page)).columnFilters), (await L.counts(page)).shown, await hf(page));
  await page.keyboard.type('x');
  await page.waitForTimeout(400);
  console.log('typed x afterwards: focus', JSON.stringify(await L.activeInfo(page)));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
