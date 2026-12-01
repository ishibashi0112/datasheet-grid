const { chromium } = require('playwright');
const path = require('path');
const BASE = process.env.RBASE || 'http://localhost:5611/repro/index.html';
const TAG = process.env.TAG || 'cand';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 1 });
  if (process.env.STATIC) await require('./serveStatic.cjs').serveStatic(ctx, 'http://static.test', process.env.STATIC);
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (!/vite\]|DevTools/.test(m.text())) logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push('[pageerror] ' + e.message));
  await page.goto(BASE + (process.env.Q || ''));
  await page.waitForSelector('.ssg-root');
  const cell = (i, k) => page.locator(`.ssg-body-row[data-row-index="${i}"] [data-ssg-col-key="${k}"]`).first();
  const pop = () => page.evaluate(() => { const p = document.querySelector('.ssg-select-editor-popover'); const e = document.querySelector('.ssg-cell-editor'); const g = document.querySelector('.ssg-root').getBoundingClientRect(); if (!p) return null; const r = p.getBoundingClientRect(); return { pop: [r.left, r.top, r.width, r.height].map(Math.round), editor: e && [e.getBoundingClientRect().top, e.getBoundingClientRect().bottom].map(Math.round), gridBottom: Math.round(g.bottom), vh: innerHeight }; });
  for (const k of ['a', 'b']) {
    // R2: 開いたまま表をホイールでスクロールしてセルを見えない所へ
    const b = await cell(6, k).boundingBox();
    await page.mouse.dblclick(b.x + 30, b.y + 10);
    await sleep(250);
    const before = await pop();
    await page.mouse.move(b.x + 30, b.y - 60);
    await page.mouse.wheel(0, 400);
    await sleep(500);
    const after = await pop();
    console.log(TAG, k, 'R2 before', JSON.stringify(before), 'after wheel', JSON.stringify(after));
    await page.screenshot({ path: path.join(__dirname, 'shots', `r2-${TAG}-${k}.png`) });
    await page.keyboard.press('Escape');
    await page.mouse.wheel(0, -2000);
    await sleep(300);
  }
  // R1: フィルハンドル(行 0 を 4 行下へ)
  for (const k of ['a', 'b']) {
    const b = await cell(0, k).boundingBox();
    await page.mouse.click(b.x + 30, b.y + 10);
    await sleep(150);
    const h = await page.locator('.ssg-fill-handle').first().boundingBox();
    await page.mouse.move(h.x + 4, h.y + 4);
    await page.mouse.down();
    const t = await cell(4, k).boundingBox();
    await page.mouse.move(t.x + 30, t.y + 10, { steps: 8 });
    await page.mouse.up();
    await sleep(300);
    const vals = await page.evaluate((k) => window.__rows.slice(0, 5).map((r) => r[k]), k);
    console.log(TAG, k, 'R1 fill', JSON.stringify(vals));
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
