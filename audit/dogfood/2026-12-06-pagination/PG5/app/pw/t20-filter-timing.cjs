const { open } = require('./common.cjs');
(async () => {
  const base = process.argv[2];
  const { browser, page } = await open(`${base}/?delay=300&savefail=0`);
  await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => window.__pg5.grid().setPage(5));
  await page.waitForTimeout(300);
  await page.evaluate(() => { window.__pg5.debug.pageEvents.length = 0; });
  await page.evaluate(() => {
    window.__samples = [];
    const t0 = performance.now();
    const tick = () => { const i = window.__pg5.grid().getPageInfo(); const pager = document.querySelector('.ssg-pager-range')?.textContent; window.__samples.push(`${Math.round(performance.now() - t0)}ms p${i.page}/${i.pageCount} rows${i.rowCount} [${pager}] ev${window.__pg5.debug.pageEvents.length}`); if (performance.now() - t0 < 1200) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  await page.fill('.ssg-root input[placeholder="グローバルフィルター"]', '佐藤');
  await page.waitForTimeout(1400);
  const s = await page.evaluate(() => window.__samples);
  const dedup = s.filter((x, i) => i === 0 || x.replace(/^\d+ms /, '') !== s[i - 1].replace(/^\d+ms /, ''));
  console.log(dedup.join('\n'));
  console.log('events', JSON.stringify(await page.evaluate(() => window.__pg5.debug.pageEvents)));
  console.log('status line', await page.textContent('[data-testid="status"]'));
  await browser.close();
})();
