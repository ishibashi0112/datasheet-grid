const { start, BASE } = require('./v2common.cjs');
(async () => {
  const h = await start('ssrmf');
  const { page, step, settle, cell } = h;
  await page.goto(`${BASE}/#v2-ssrm`);
  await page.waitForSelector('.ssg-body-row[data-row-key="1"]');
  await settle(900);
  const rowsInfo = () => page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 6).map((r) => ({ key: r.getAttribute('data-row-key'), cls: r.className, tags: r.querySelector('[data-ssg-col-key="tags"]')?.innerText.replace(/\s+/g, ' ') })));
  await step('ssrm:set-filter-tags', async () => {
    await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { tags: { kind: 'set', values: ['night'] } } } }));
    await settle(1500);
    const a = await rowsInfo();
    const bar = (await page.locator('.ssg-bar--top').innerText()).replace(/\s+/g, ' ');
    const req = await page.evaluate(() => (window.__log || []).filter((l) => l.type === 'getRows').slice(-1));
    await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { tags: { kind: 'set', values: ['night', ''] } } } }));
    await settle(1500);
    const b = await rowsInfo();
    await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: {} } }));
    await settle(800);
    return { a, bar, req, b };
  });
  await h.finish('ssrm-filter.json');
})();
