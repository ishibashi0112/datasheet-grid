const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3672';
const OUT = require('path').join(__dirname, '..', 'shots');
async function open(path = '/', opts = {}) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, ...opts });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => {
    const t = m.text();
    if (/Download the React DevTools|\[HMR\]|\[Fast Refresh\]/.test(t)) return;
    logs.push(`[${m.type()}] ${t}`);
  });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(800);
  return { browser, ctx, page, logs };
}
// 下部バーの文字(差分のチップ)
async function barText(page) {
  return page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip--diff')].map((e) => e.textContent).join(' / '));
}
async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.png` });
}
// 自分の控え: 今の rows と baseline を列ごとに比べる
async function myDiff(page) {
  return page.evaluate(() => {
    const keys = ['sku', 'name', 'nameJa', 'warehouse', 'qty', 'unitPrice', 'updatedAt'];
    const rows = window.__rd2.rows();
    const base = window.__rd2.baseline();
    const b = new Map(base.map((r) => [r.sku, r]));
    const r = new Set(rows.map((x) => x.sku));
    let cells = 0, changedRows = 0, added = 0;
    for (const row of rows) {
      const o = b.get(row.sku);
      if (!o) { added++; continue; }
      let c = 0;
      for (const k of keys) if (!Object.is(o[k], row[k])) c++;
      cells += c;
      if (c) changedRows++;
    }
    const removed = base.filter((x) => !r.has(x.sku)).length;
    return { rows: rows.length, cells, changedRows, added, removed };
  });
}
async function cellRect(page, rowKey, colKey) {
  return page.evaluate(([rk, ck]) => {
    const row = [...document.querySelectorAll(`[data-row-key="${rk}"]`)];
    for (const r of row) {
      const c = r.querySelector(`[data-ssg-col-key="${ck}"]`);
      if (c) { const b = c.getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; }
    }
    return null;
  }, [rowKey, colKey]);
}
module.exports = { open, barText, shot, myDiff, cellRect, BASE, OUT };
