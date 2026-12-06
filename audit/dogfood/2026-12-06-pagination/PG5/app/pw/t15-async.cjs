const { open, shot, verifyRendered, cellAtHeader, pagerClick } = require('./common.cjs');
(async () => {
  const base = process.argv[2] || 'http://localhost:5685';
  const log = (...a) => console.log(...a);
  const { browser, page, logs } = await open(`${base}/?mode=async&delay=1500&savefail=0`);
  const info = () => page.evaluate(() => window.__pg5.grid()?.getPageInfo());
  await page.waitForTimeout(300);
  log('first load', await page.evaluate(() => document.querySelector('.grid-area')?.textContent.slice(0, 80)), 'root?', await page.evaluate(() => !!document.querySelector('.ssg-root')));
  await shot(page, 't15-async-first.png');
  await page.waitForFunction(() => !!document.querySelector('.ssg-root [role="row"][data-row-key]'), null, { timeout: 15000 });
  await page.waitForTimeout(400);
  log('loaded', JSON.stringify(await info()), 'loadingClass', await page.evaluate(() => !!document.querySelector('.ssg-root--loading')));
  await page.evaluate(() => window.__pg5.grid().setPage(4));
  await page.waitForTimeout(300);
  // 編集
  let c = await cellAtHeader(page, 203, 'memo');
  await page.mouse.click(c.x, c.y);
  await page.keyboard.press('F2'); await page.keyboard.press('Control+A');
  await page.keyboard.type('async 編集'); await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  log('edit async', JSON.stringify(await page.evaluate(() => window.__pg5.debug.rowsChanges.at(-1))), 'changes', JSON.stringify(await page.evaluate(() => window.__pg5.grid().getChanges().rows.map((r) => r.rowKey + ':' + r.columnKeys))), 'cell', (await cellAtHeader(page, 203, 'memo'))?.text);
  // 店舗を替える → isPending
  await page.selectOption('[data-testid="shop"]', '新宿店');
  const probes = [];
  for (let i = 0; i < 6; i++) {
    await page.waitForTimeout(250);
    probes.push(await page.evaluate(() => ({ root: !!document.querySelector('.ssg-root'), loading: !!document.querySelector('.ssg-root--loading'), busy: document.querySelector('[role="grid"]')?.getAttribute('aria-busy'), fallback: !!document.querySelector('.fallback'), page: window.__pg5.grid()?.getPageInfo()?.page, rows: window.__pg5.grid()?.getPageInfo()?.rowCount })));
  }
  log('shop change probes', JSON.stringify(probes));
  await shot(page, 't15-async-refetch.png');
  await page.waitForTimeout(2000);
  log('after refetch', JSON.stringify(await info()), JSON.stringify((await verifyRendered(page)).problems.slice(0, 3)));
  log('LOGS\n' + logs.filter((l) => !l.includes('[vite]')).join('\n').slice(0, 4000));
  await browser.close();
})();
