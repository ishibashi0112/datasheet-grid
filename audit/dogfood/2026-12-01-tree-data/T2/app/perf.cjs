const { chromium } = require('playwright');
const path = require('path');
const BASE = 'http://localhost:5632/';
const query = process.argv[2] || '?arrive=0';
const label = process.argv[3] || query;
const flat = query.includes('flat=1');
const R = { label };
const timed = async (page, name, action) => {
  const t0 = await page.evaluate(() => window.__mark());
  await action();
  const res = await page.evaluate((t) => window.__settle(t), t0);
  R[name] = res;
  return res;
};
const hdr = (page, title) => page.evaluate((t) => {
  const h = [...document.querySelectorAll('[role=columnheader]')].find((e) => e.textContent.trim().startsWith(t));
  const r = h.getBoundingClientRect();
  return { x: r.x + 30, y: r.y + r.height / 2 };
}, title);
const heap = async (cdp) => {
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.collectGarbage');
  const u = await cdp.send('Runtime.getHeapUsage');
  return Math.round(u.usedSize / 1048576);
};
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  await page.addInitScript({ path: path.join(__dirname, 'perf-init.js') });
  const cdp = await page.context().newCDPSession(page);
  await page.goto(BASE + query);
  await page.waitForSelector('.ssg-body-row[data-pane="center"]', { timeout: 120000 });
  const init = await page.evaluate(() => window.__settle(0, 500));
  const nav = await page.evaluate(() => ({ genMs: Math.round(window.__t2.genMs), firstRowAt: Math.round(window.__perfLog.firstRowAt), firstPaint: Math.round(window.__perfLog.firstPaintAfterRows), noLoaf: window.__perfLog.noLoaf }));
  R.initial = { ...nav, settledFromNav: init.settledMs, longFrames: init.longFrames, longFrameMax: init.longFrameMax };
  R.heapInitialMB = await heap(cdp);
  // 下へ 1 つ動く(アプリの再描画 = onActiveCellChange)
  const b = await page.evaluate(() => { const c = document.querySelector('.ssg-body-row[data-pane="center"] [data-ssg-col-key="size"]'); const r = c.getBoundingClientRect(); return { x: r.x + 20, y: r.y + 10 }; });
  await page.mouse.click(b.x, b.y);
  await page.waitForTimeout(300);
  const downs = [];
  for (let i = 0; i < 5; i++) {
    const r = await timed(page, 'arrowDown', () => page.keyboard.press('ArrowDown'));
    downs.push(r.eventMax || r.settledMs);
  }
  R.arrowDown = { eventMs: downs };
  // 1 件届く(rows の差し替え)
  const adds = [];
  for (let i = 0; i < 5; i++) {
    const r = await timed(page, 'addOne', () => page.click('[data-testid=add-one]'));
    adds.push(`${r.eventMax}/${r.settledMs}`);
  }
  R.addOne = { 'event/settled': adds };
  if (!flat) {
    await timed(page, 'expandAll', () => page.click('[data-testid=expand-all]'));
    R.heapExpandedMB = await heap(cdp);
  }
  // サイズで並べ替え(Shift+見出し)
  const hs = await hdr(page, 'サイズ');
  await timed(page, 'sortSize', async () => { await page.keyboard.down('Shift'); await page.mouse.click(hs.x, hs.y); await page.keyboard.up('Shift'); });
  await timed(page, 'sortSize2', async () => { await page.keyboard.down('Shift'); await page.mouse.click(hs.x, hs.y); await page.keyboard.up('Shift'); });
  await timed(page, 'sortOff', async () => { await page.keyboard.down('Shift'); await page.mouse.click(hs.x, hs.y); await page.keyboard.up('Shift'); });
  // 縦の連続スクロール(全部開いた状態 / 平らな表)
  const sb = await page.evaluate(() => { const r = document.querySelector('.ssg-scroll-container').getBoundingClientRect(); return { x: r.x + 400, y: r.y + 300 }; });
  await page.mouse.move(sb.x, sb.y);
  await page.evaluate(() => { const P = window.__perfLog; P.frames = []; let last = performance.now(); P.scrolling = true; const f = () => { const n = performance.now(); P.frames.push(n - last); last = n; if (P.scrolling) requestAnimationFrame(f); }; requestAnimationFrame(f); });
  const t0s = await page.evaluate(() => window.__mark());
  for (let i = 0; i < 120; i++) { await page.mouse.wheel(0, 240); await page.waitForTimeout(16); }
  await page.waitForTimeout(300);
  const fr = await page.evaluate((t) => { const P = window.__perfLog; P.scrolling = false; const f = P.frames.slice(1).sort((a, b) => a - b); const lo = P.loaf.filter((l) => l.start >= t); return { frames: f.length, avg: +(f.reduce((s, x) => s + x, 0) / f.length).toFixed(1), p95: +f[Math.floor(f.length * 0.95)].toFixed(1), max: +f[f.length - 1].toFixed(1), over50: f.filter((x) => x > 50).length, longFrames: lo.length, scrollTop: Math.round(document.querySelector('.ssg-scroll-container').scrollTop) }; }, t0s);
  R.scroll = fr;
  // Ctrl+End / Ctrl+Home
  await page.mouse.click(b.x, b.y + 300);
  await page.waitForTimeout(200);
  await timed(page, 'ctrlEnd', () => page.keyboard.press('Control+End'));
  await timed(page, 'ctrlHome', () => page.keyboard.press('Control+Home'));
  if (!flat) {
    await timed(page, 'collapseAll', () => page.click('[data-testid=collapse-all]'));
    await timed(page, 'revealDeep', () => page.click('[data-testid=reveal]'));
    await timed(page, 'expandAll2', () => page.click('[data-testid=expand-all]'));
    await timed(page, 'collapseAll2', () => page.click('[data-testid=collapse-all]'));
  }
  // 全体フィルターに 1 文字ずつ
  const input = page.getByPlaceholder('グローバルフィルター');
  await input.click();
  const keys = [];
  const tf = await page.evaluate(() => window.__mark());
  for (const ch of ['議', '事', '録']) {
    await page.keyboard.type(ch);
    await page.waitForTimeout(200);
  }
  const fres = await page.evaluate((t) => window.__settle(t, 800), tf);
  R.globalFilter = { settledMsFromFirstKey: fres.settledMs, eventMax: fres.eventMax, longFrames: fres.longFrames, longFrameMax: fres.longFrameMax, events: fres.events, count: await page.evaluate(() => document.querySelector('.ssg-scroll-container').getAttribute('aria-rowcount')) };
  await timed(page, 'filterClear', async () => { await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); });
  R.heapEndMB = await heap(cdp);
  R.errors = errors.slice(0, 5);
  console.log(JSON.stringify(R));
  await browser.close();
})();
