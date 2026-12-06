const { open, sortBy, pagerClick } = require('./common.cjs');
(async () => {
  const base = process.argv[2];
  const { browser, page, logs } = await open(`${base}/?delay=400&savefail=0`);
  const ev = async (label) => {
    const r = await page.evaluate(() => { const d = window.__pg5.debug; const out = { pages: d.pageEvents.map((e) => `${e.page}/${e.pageCount}@${e.pageSize}`), states: d.stateEvents.map((s) => `${s.page}@${s.pageSize}:${(s.sort || []).length}`) }; d.pageEvents.length = 0; d.stateEvents.length = 0; return out; });
    console.log(label, JSON.stringify(r));
  };
  await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
  await page.waitForTimeout(500);
  await ev('initial');
  await pagerClick(page, 'ページ 5'); await page.waitForTimeout(300); await ev('click page 5');
  await page.selectOption('.ssg-pager-size-select', '100'); await page.waitForTimeout(300); await ev('size 100');
  await sortBy(page, '人数', '降順'); await page.waitForTimeout(300); await ev('sort');
  await page.evaluate(() => window.__pg5.grid().setPage(20)); await page.waitForTimeout(300); await ev('setPage(20)');
  await page.evaluate(() => window.__pg5.grid().setPage(20)); await page.waitForTimeout(300); await ev('setPage(20) again');
  await page.evaluate(() => window.__pg5.grid().setPage(999)); await page.waitForTimeout(300); await ev('setPage(999)');
  await page.evaluate(() => window.__pg5.grid().setPage(-3)); await page.waitForTimeout(300); await ev('setPage(-3)');
  await page.evaluate(() => window.__pg5.grid().setPageSize(33.7)); await page.waitForTimeout(300); await ev('setPageSize(33.7)');
  console.log('options', await page.evaluate(() => [...document.querySelectorAll('.ssg-pager-size-select option')].map((o) => o.value).join(',')), JSON.stringify(await page.evaluate(() => window.__pg5.grid().getPageInfo())));
  await page.evaluate(() => window.__pg5.grid().setPageSize(0)); await page.waitForTimeout(300); await ev('setPageSize(0)');
  console.log('after 0', JSON.stringify(await page.evaluate(() => window.__pg5.grid().getPageInfo())));
  await page.evaluate(() => window.__pg5.grid().setPage(5)); await page.waitForTimeout(300); await ev('setPage(5)');
  // グローバルフィルター
  await page.fill('.ssg-root input[placeholder="グローバルフィルター"]', '佐藤'); await page.waitForTimeout(800); await ev('global filter');
  console.log('after filter', JSON.stringify(await page.evaluate(() => window.__pg5.grid().getPageInfo())));
  await page.selectOption('[data-testid="shop"]', '池袋店'); await page.waitForTimeout(2000); await ev('shop change');
  console.log('after shop', JSON.stringify(await page.evaluate(() => window.__pg5.grid().getPageInfo())));
  await page.evaluate(() => window.__pg5.grid().applyState({ page: 3 })); await page.waitForTimeout(300); await ev('applyState page 3');
  console.log('applyState', JSON.stringify(await page.evaluate(() => window.__pg5.grid().getPageInfo())));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools') && !l.includes('EFFECT_') && !l.includes('in <App>') && !l.includes('at http')).join('\n'));
  await browser.close();
})();
