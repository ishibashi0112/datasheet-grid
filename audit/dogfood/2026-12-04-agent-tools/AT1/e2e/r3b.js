const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 500 }, deviceScaleFactor: 1 });
  await page.goto('http://localhost:3681/repro', { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__agentTools && window.__grid);
  // 隠れたタブの代わり: rAF を止める(Chrome は隠れたタブで rAF を呼ばない)
  await page.evaluate(() => {
    window.__queued = [];
    window.__origRaf = window.requestAnimationFrame;
    window.requestAnimationFrame = (cb) => { window.__queued.push(cb); return window.__queued.length; };
    Object.defineProperty(document, 'visibilityState', { get: () => 'hidden', configurable: true });
    Object.defineProperty(document, 'hidden', { get: () => true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  for (const [name, input] of [
    ['grid_get_view', {}],
    ['grid_set_view', { mode: 'replace', filters: [], sort: [{ column: 'qty', direction: 'desc' }], search: null, hide: [], show: [] }],
    ['grid_set_cells', { edits: [{ rowKey: 1, column: 'name', value: 'bg' }] }],
    ['grid_read_rows', { start: 0, count: 2, columns: ['name'] }],
    ['grid_go_to_row', { rowKey: 3, index: null, column: 'name' }],
  ]) {
    const t0 = Date.now();
    const out = await page.evaluate(([n, i]) => Promise.race([
      window.__agentTools.execute(n, i).then((r) => ({ r })),
      new Promise((res) => setTimeout(() => res({ timeout: '10s' }), 10000)),
    ]), [name, input]);
    console.log(name, JSON.stringify(out).slice(0, 200), (Date.now() - t0) + 'ms');
  }
  console.log('queued rAF callbacks:', await page.evaluate(() => window.__queued.length));
  await browser.close();
})();
