const { open, shot, verifyRendered, cellAtHeader, pagerClick } = require('./common.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const base = process.argv[3] || 'http://localhost:5685';
  const { browser, page, logs } = await open(`${base}/?mode=${mode}&delay=800&savefail=0`);
  const log = (...a) => console.log(...a);
  const info = () => page.evaluate(() => window.__pg5.grid()?.getPageInfo());
  await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  await pagerClick(page, 'ページ 4');
  await page.waitForTimeout(300);
  await page.selectOption('.ssg-pager-size-select', '20');
  await page.waitForTimeout(300);
  log('before hide', JSON.stringify(await info()), 'saved state', await page.evaluate(() => sessionStorage.getItem('pg5-reservations-grid')));
  log('stateEvents', await page.evaluate(() => window.__pg5.debug.stateEvents.length), JSON.stringify(await page.evaluate(() => window.__pg5.debug.stateEvents.map((s) => [s.page, s.pageSize]))));
  // Show で隠す → 出す
  await page.click('[data-testid="visible"]');
  await page.waitForTimeout(300);
  log('hidden: handle getPageInfo', JSON.stringify(await info()), 'getState page', JSON.stringify(await page.evaluate(() => { const s = window.__pg5.grid().getState(); return [s.page, s.pageSize]; })), 'getSelection', JSON.stringify(await page.evaluate(() => window.__pg5.grid().getSelection())), 'getRowCounts', JSON.stringify(await page.evaluate(() => window.__pg5.grid().getRowCounts())));
  await page.evaluate(() => window.__pg5.grid().setPage(0));
  await page.click('[data-testid="visible"]');
  await page.waitForTimeout(500);
  log('shown again', JSON.stringify(await info()), 'verify', JSON.stringify((await verifyRendered(page)).problems.slice(0, 3)));
  const pagerText = await page.evaluate(() => document.querySelector('.ssg-pager')?.textContent);
  log('pager text', pagerText);
  // ページを読み込み直す(initialState が sessionStorage から)
  await page.reload();
  await page.waitForTimeout(200);
  log('after browser reload (loading) info', JSON.stringify(await info()), 'pager', await page.evaluate(() => document.querySelector('.ssg-pager')?.textContent));
  await shot(page, `t11-${mode}-reload-skeleton.png`);
  await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  log('stateEvents after reload', JSON.stringify(await page.evaluate(() => window.__pg5.debug.stateEvents.map((s) => [s.page, s.pageSize]))));
  log('after browser reload loaded', JSON.stringify(await info()), 'pageEvents', JSON.stringify(await page.evaluate(() => window.__pg5.debug.pageEvents)), 'verify', JSON.stringify((await verifyRendered(page)).problems.slice(0, 3)));
  await shot(page, `t11-${mode}-reload-loaded.png`);
  log('LOGS\n' + logs.filter((l) => !l.includes('[vite]')).join('\n').slice(0, 3000));
  await page.evaluate(() => sessionStorage.clear());
  await browser.close();
})();
