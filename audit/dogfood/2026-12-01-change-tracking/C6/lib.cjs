const { chromium } = require('playwright');
exports.launch = async (url, { width = 1400, height = 900, dsf = 1, colorScheme = 'light' } = {}) => {
  const browser = await chromium.launch({ args: ['--enable-precise-memory-info', '--js-flags=--expose-gc'] });
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dsf, colorScheme });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (!/vite\]|React DevTools/.test(m.text())) logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`));
  await page.goto(url);
  await page.waitForSelector('.ssg-body-cell', { timeout: 120000 });
  await page.waitForTimeout(300);
  return { browser, ctx, page, logs };
};
// DOM の印と getChanges() を照らし合わせる
exports.checkMarks = (page) => page.evaluate(() => {
  const ch = window.__c6.grid.getChanges();
  const expect = new Map();
  for (const r of ch.rows) expect.set(String(r.rowKey), new Set(r.columnKeys));
  const problems = [];
  let markedCells = 0, markedRowHeaders = 0, cellsSeen = 0, rowsSeen = new Set();
  for (const c of document.querySelectorAll('.ssg-body-cell')) {
    const row = c.closest('[data-row-key]');
    if (!row || row.closest('.ssg-pinned-rows, .ssg-total-row')) continue;
    const key = row.getAttribute('data-row-key');
    const col = c.getAttribute('data-ssg-col-key');
    if (!col) continue;
    cellsSeen++; rowsSeen.add(key);
    const marked = c.classList.contains('ssg-body-cell--unsaved');
    const hasMark = !!c.querySelector(':scope > .ssg-unsaved-mark');
    if (marked) markedCells++;
    const exp = expect.get(key)?.has(col) ?? false;
    if (marked !== exp || hasMark !== exp) problems.push({ type: 'cell', key, col, marked, hasMark, exp });
  }
  for (const row of document.querySelectorAll('.ssg-body-row[data-row-key]')) {
    const key = row.getAttribute('data-row-key');
    const exp = expect.has(key);
    const marked = row.classList.contains('ssg-body-row--unsaved');
    if (marked !== exp) problems.push({ type: 'row', key, pane: row.getAttribute('data-pane'), marked, exp });
    const rh = row.querySelector('.ssg-row-header-cell');
    if (rh) {
      const m = rh.classList.contains('ssg-row-header-cell--unsaved');
      if (m) markedRowHeaders++;
      if (m !== exp) problems.push({ type: 'rowHeader', key, marked: m, exp });
    }
  }
  const chip = document.querySelector('.ssg-bar-chip--unsaved')?.textContent ?? null;
  return { rowCount: ch.rowCount, cellCount: ch.cellCount, summary: window.__c6.summary, chip, cellsSeen, rowsSeen: rowsSeen.size, markedCells, markedRowHeaders, problems: problems.slice(0, 20), problemCount: problems.length };
});
exports.cell = (page, rowKey, colKey) => page.locator(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first();
exports.mod = process.platform === 'darwin' ? 'Meta' : 'Control';
// 画面に見えている(中央ペインの)行のキーを上から順に
exports.visibleRowKeys = (page) => page.evaluate(() => {
  const grid = document.querySelector('[role="grid"]').getBoundingClientRect();
  const header = document.querySelector('.ssg-header-row, [role="row"][aria-rowindex="1"]')?.getBoundingClientRect();
  const top = (header ? header.bottom : grid.top) + 2;
  return [...document.querySelectorAll('.ssg-body-row[data-pane="center"][data-row-key]')]
    .map((r) => ({ k: r.getAttribute('data-row-key'), y: r.getBoundingClientRect().top, b: r.getBoundingClientRect().bottom }))
    .filter((r) => r.y >= top && r.b <= grid.bottom - 40)
    .sort((a, b) => a.y - b.y).map((r) => r.k);
});
exports.installProbe = (page) => page.evaluate(() => {
  if (window.__probe) return;
  window.__probe = { keyAt: 0, key: '', longTasks: [] };
  window.addEventListener('keydown', (e) => { window.__probe.keyAt = e.timeStamp; window.__probe.key = e.key; }, true);
  window.addEventListener('pointerdown', (e) => { window.__probe.pointerAt = e.timeStamp; }, true);
  window.addEventListener('dblclick', (e) => { window.__probe.dblAt = e.timeStamp; }, true);
  try {
    new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__probe.longTasks.push({ start: e.startTime, dur: e.duration }); }).observe({ type: 'longtask', buffered: false });
  } catch {}
});
// rows の変化が描かれるまで待ち、keydown からの時間を返す
exports.waitRowsCommit = async (page, prevCount, startField = 'keyAt', timeout = 120000) => {
  await page.waitForFunction((c) => window.__c6.perf.rowsChangeCount > c && window.__c6.perf.paintAt > window.__c6.perf.commitAt, prevCount, { timeout, polling: 50 });
  return page.evaluate((f) => {
    const p = window.__c6.perf, s = window.__probe[f];
    const lt = window.__probe.longTasks.filter((t) => t.start >= s - 1);
    return { toRowsChange: +(p.rowsChangeAt - s).toFixed(1), toCommit: +(p.commitAt - s).toFixed(1), toPaint: +(p.paintAt - s).toFixed(1), longTaskMax: lt.length ? Math.max(...lt.map((t) => t.dur)) : 0, longTaskSum: lt.reduce((n, t) => n + t.dur, 0) };
  }, startField);
};
exports.rowsCount = (page) => page.evaluate(() => window.__c6.perf.rowsChangeCount);
exports.scrollFrames = async (page, { dx = 0, dy = 100, durationMs = 3000, interval = 16, x = 700, y = 450 } = {}) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const m0 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  await page.mouse.move(x, y);
  await page.evaluate(() => {
    window.__frames = []; let last = performance.now(); window.__frameRun = true;
    const loop = (t) => { window.__frames.push(t - last); last = t; if (window.__frameRun) requestAnimationFrame(loop); };
    requestAnimationFrame(loop); window.__probe.longTasks = [];
  });
  const start = Date.now(); let wheels = 0;
  while (Date.now() - start < durationMs) { await page.mouse.wheel(dx, dy); wheels++; await page.waitForTimeout(interval); }
  await page.waitForTimeout(300);
  const m1 = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  await cdp.detach();
  const r = await page.evaluate(() => {
    window.__frameRun = false; const f = window.__frames.slice(2).sort((a, b) => a - b);
    const avg = f.reduce((a, b) => a + b, 0) / f.length;
    return { frames: f.length, avg: +avg.toFixed(1), p50: +f[Math.floor(f.length * 0.5)].toFixed(1), p95: +f[Math.floor(f.length * 0.95)].toFixed(1), max: +f[f.length - 1].toFixed(1), over33: f.filter((x) => x > 33.4).length, longTaskSum: Math.round(window.__probe.longTasks.reduce((n, t) => n + t.dur, 0)) };
  });
  r.wheels = wheels;
  r.scriptMs = Math.round((m1.ScriptDuration - m0.ScriptDuration) * 1000);
  r.taskMs = Math.round((m1.TaskDuration - m0.TaskDuration) * 1000);
  r.layoutMs = Math.round((m1.LayoutDuration - m0.LayoutDuration) * 1000);
  r.styleMs = Math.round((m1.RecalcStyleDuration - m0.RecalcStyleDuration) * 1000);
  return r;
};
exports.heap = async (page) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.collectGarbage');
  const u = await cdp.send('Runtime.getHeapUsage');
  await cdp.detach();
  return Math.round(u.usedSize / 1024 / 1024);
};
// keydown から、条件が満たされて描かれるまでの時間
exports.timeUntil = async (page, pressFn, predSrc, timeout = 60000) => {
  const p = page.evaluate(({ predSrc, timeout }) => new Promise((res) => {
    const pred = new Function(`return (${predSrc})`);
    const t0 = performance.now();
    const check = () => {
      if (window.__probe.keyAt >= t0 && pred()) requestAnimationFrame(() => setTimeout(() => res(+(performance.now() - window.__probe.keyAt).toFixed(1)), 0));
      else if (performance.now() - t0 > timeout) res(-1);
      else requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  }), { predSrc, timeout });
  await page.waitForTimeout(50);
  await pressFn();
  return p;
};
exports.median = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
