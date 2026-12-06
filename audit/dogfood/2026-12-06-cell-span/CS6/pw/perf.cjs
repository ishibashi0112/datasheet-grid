// 10 万行の表の重さ(本番ビルド): node perf.cjs <port> <label>
const { chromium } = require('playwright');
const port = process.argv[2];
const label = process.argv[3];

const frames = (page, n = 2) =>
  page.evaluate((n) => new Promise((r) => {
    let i = 0;
    const f = () => (++i >= n ? r() : requestAnimationFrame(f));
    requestAnimationFrame(f);
  }), n);

(async () => {
  const browser = await chromium.launch();
  const results = [];
  for (let iter = 0; iter < 3; iter++) {
    const ctx = await browser.newContext({ viewport: { width: 1400, height: 1000 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const t0 = Date.now();
    await page.goto(`http://127.0.0.1:${port}/?scene=perf`);
    await page.waitForSelector('[data-pane="center"].ssg-body-row[data-row-key]');
    await frames(page);
    const load = Date.now() - t0;
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('HeapProfiler.collectGarbage');
    const heap = (await cdp.send('Runtime.getHeapUsage')).usedSize;
    // 並べ替え(数量の降順)
    const sort = await page.evaluate(async () => {
      const t = performance.now();
      window.__grid.applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return performance.now() - t;
    });
    // セルを押して Ctrl+End
    const cell = await page.locator('[data-pane="center"].ssg-body-row[data-row-key] [data-ssg-col-key="name"]').first().boundingBox();
    await page.mouse.click(cell.x + 20, cell.y + 10);
    const ctrlEnd = await page.evaluate(async () => {
      const t = performance.now();
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', code: 'End', ctrlKey: true, bubbles: true }));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return performance.now() - t;
    });
    // ホイールで 30 回(1 回 1,500px)
    await page.mouse.move(700, 500);
    await page.evaluate(() => window.__grid.scrollToTop());
    await frames(page);
    const t1 = Date.now();
    for (let i = 0; i < 30; i++) {
      await page.mouse.wheel(0, 1500);
      await frames(page, 1);
    }
    await frames(page);
    const wheel = Date.now() - t1;
    // 1 セル直して確定
    await page.mouse.click(cell.x + 20, cell.y + 10);
    const edit = await page.evaluate(async () => {
      const el = document.activeElement;
      const t = performance.now();
      el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', code: 'Delete', bubbles: true }));
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return performance.now() - t;
    });
    // 絞り込み
    const filter = await page.evaluate(async () => {
      const t = performance.now();
      window.__grid.applyState({ filters: { globalText: 'ベアリング', columnFilters: {} } });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      return performance.now() - t;
    });
    await cdp.send('HeapProfiler.collectGarbage');
    const heap2 = (await cdp.send('Runtime.getHeapUsage')).usedSize;
    results.push({ load, heapMB: +(heap / 1048576).toFixed(1), sort: +sort.toFixed(1), ctrlEnd: +ctrlEnd.toFixed(1), wheel, edit: +edit.toFixed(1), filter: +filter.toFixed(1), heapAfterMB: +(heap2 / 1048576).toFixed(1), errors });
    await ctx.close();
  }
  await browser.close();
  console.log(label, JSON.stringify(results));
})();
