// Production perf: tree (all expanded) vs flat, same 3000 rows. Run: node scripts/perf.js
const L = require('./lib');

async function measure(flat) {
  await L.resetServer();
  const { browser, page } = await L.launch();
  const t0 = Date.now();
  await page.goto(`${L.BASE}/wbs${flat ? '?flat=1' : ''}`, { waitUntil: 'load' });
  await page.waitForSelector(flat ? '.ssg-body-row [data-ssg-col-key=effort]' : '.ssg-tree-cell');
  const firstRows = Date.now() - t0;
  await page.waitForFunction(() => !!window.__wbsGrid);
  await page.waitForTimeout(500);
  const r = { firstRows };
  const timeOp = (fn) => page.evaluate(async (src) => {
    const f = new Function('g', src);
    const t = performance.now();
    f(window.__wbsGrid);
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    return performance.now() - t;
  }, fn);
  if (!flat) {
    r.expandAll = await timeOp('g.expandAllTreeRows()');
    r.collapseAll = await timeOp('g.collapseAllTreeRows()');
    r.expandAll2 = await timeOp('g.expandAllTreeRows()');
  }
  r.sortDesc = await timeOp("g.applyState({ sort: [{ columnKey: 'effort', direction: 'desc' }] })");
  r.sortName = await timeOp("g.applyState({ sort: [{ columnKey: 'name', direction: 'asc' }] })");
  r.sortClear = await timeOp('g.applyState({ sort: [] })');
  r.filter = await timeOp("g.applyState({ filters: { globalText: 'review' } })");
  r.filterClear = await timeOp("g.applyState({ filters: { globalText: '' } })");
  // global filter typing latency: type 6 chars measure keydown->next frame
  const fb = page.locator('input[placeholder="Filter all columns"]');
  await fb.click();
  const lat = [];
  for (const ch of 'review') {
    const t = Date.now();
    await page.keyboard.type(ch);
    await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))));
    lat.push(Date.now() - t);
  }
  r.typeLatency = lat.join('/');
  await page.waitForTimeout(800);
  await fb.fill('');
  await page.waitForTimeout(800);
  // edit leaf commit (aggregates recompute)
  await page.evaluate(() => window.__wbsGrid.revealRow('T-0004'));
  await page.waitForTimeout(300);
  await L.clickCell(page, 'T-0004', 'effort');
  const te = await page.evaluate(async () => {
    const t = performance.now();
    window.__wbsGrid.applyRows((rows) => rows.map((x) => (x.id === 'T-0004' ? { ...x, effort: 9 } : x)));
    await new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res)));
    return performance.now() - t;
  });
  r.editCommit = te;
  // scroll frames
  r.scroll = await page.evaluate(async () => {
    const el = document.querySelector('.ssg-scroll-container');
    el.scrollTop = 0;
    const frames = [];
    let last = performance.now();
    let y = 0;
    await new Promise((res) => {
      const step = () => {
        const now = performance.now();
        frames.push(now - last);
        last = now;
        y += 120;
        el.scrollTop = y;
        if (frames.length < 120) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
    frames.shift();
    frames.sort((a, b) => a - b);
    const avg = frames.reduce((a, b) => a + b, 0) / frames.length;
    return `avg ${avg.toFixed(1)} p95 ${frames[Math.floor(frames.length * 0.95)].toFixed(1)} max ${frames.at(-1).toFixed(1)}`;
  });
  r.ctrlEnd = await page.evaluate(async () => {
    const t = performance.now();
    document.querySelector('.ssg-shell')?.focus();
    return 0;
  });
  await L.scrollTo(page, 0);
  await page.waitForTimeout(300);
  await L.clickCell(page, 'T-0001', 'code');
  const tce = Date.now();
  await page.keyboard.press('Control+End');
  await page.evaluate(() => new Promise((res) => requestAnimationFrame(() => requestAnimationFrame(res))));
  r.ctrlEnd = Date.now() - tce;
  r.heapMB = await page.evaluate(() => (performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(1) : 'n/a'));
  await browser.close();
  return r;
}

(async () => {
  for (let i = 0; i < 2; i++) {
    const tree = await measure(false);
    const flat = await measure(true);
    const fmt = (o) => Object.entries(o).map(([k, v]) => `${k}=${typeof v === 'number' ? v.toFixed(0) : v}`).join(' ');
    console.log(`run ${i + 1} TREE: ${fmt(tree)}`);
    console.log(`run ${i + 1} FLAT: ${fmt(flat)}`);
  }
})().catch((e) => { console.error(e); process.exit(1); });
