const { open, shot, verifyRendered, cellAtHeader, pagerClick, visibleRows } = require('./common.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const base = process.argv[3] || 'http://localhost:5685';
  const log = (...a) => console.log(...a);
  const { browser, page, logs } = await open(`${base}/?mode=${mode}&delay=300&savefail=0`);
  const info = () => page.evaluate(() => window.__pg5.grid()?.getPageInfo());
  const scrollInfo = () => page.evaluate(() => { const s = document.querySelector('.ssg-scroll-container'); return { sh: s.scrollHeight, ch: s.clientHeight, st: s.scrollTop }; });
  await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__pg5.grid().setPage(3)); // 151-200
  await page.waitForTimeout(300);
  let c = await cellAtHeader(page, 160, 'customer');
  await page.mouse.click(c.x, c.y);
  const n0 = await page.evaluate(() => window.__pg5.debug.pageEvents.length);
  await page.click('[data-testid="auto-page"]');
  await page.waitForTimeout(600);
  log('auto on', JSON.stringify(await info()), 'events', JSON.stringify(await page.evaluate((n0) => window.__pg5.debug.pageEvents.slice(n0), n0)), 'scroll', JSON.stringify(await scrollInfo()), 'pager', await page.evaluate(() => document.querySelector('.ssg-pager')?.textContent));
  log('sel', JSON.stringify(await page.evaluate(() => window.__pg5.grid().getSelection())));
  const v = await verifyRendered(page);
  log('verify', JSON.stringify(v));
  const vis = (await visibleRows(page)).filter((r) => r.visible).map((r) => r.header);
  log('visible headers', JSON.stringify(vis));
  await shot(page, `t14-${mode}-auto.png`);
  await page.locator('.ssg-pager button[aria-label="次のページ"]').click();
  await page.waitForTimeout(300);
  log('next', JSON.stringify(await info()), JSON.stringify((await verifyRendered(page)).problems));
  // ウィンドウの大きさを変える
  for (const h of [600, 900, 500, 800]) {
    const k0 = await page.evaluate(() => window.__pg5.debug.pageEvents.length);
    const first = (await info()).firstRow;
    await page.setViewportSize({ width: 1280, height: h });
    await page.waitForTimeout(600);
    const i = await info();
    log(`resize h=${h}`, JSON.stringify(i), 'prevFirstRow', first, 'contains prev first row?', first >= i.firstRow && first < i.firstRow + i.pageSize, 'events', (await page.evaluate(() => window.__pg5.debug.pageEvents.length)) - k0, 'scroll', JSON.stringify(await scrollInfo()));
  }
  await shot(page, `t14-${mode}-auto-800.png`);
  // auto off
  await page.click('[data-testid="auto-page"]');
  await page.waitForTimeout(500);
  log('auto off', JSON.stringify(await info()), 'pager', await page.evaluate(() => document.querySelector('.ssg-pager')?.textContent));
  log('LOGS\n' + logs.filter((l) => !l.includes('[vite]')).join('\n').slice(0, 3000));
  await browser.close();
})();
