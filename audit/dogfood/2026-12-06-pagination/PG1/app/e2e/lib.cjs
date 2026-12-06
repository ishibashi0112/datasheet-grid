const { chromium } = require('playwright');
const SHOTS = __dirname + '/../../shots/';
async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1400, height: 900 },
    deviceScaleFactor: opts.dsf || 1,
    colorScheme: opts.colorScheme || 'light',
    ...(opts.context || {}),
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: opts.base || 'http://localhost:5681' });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  return { browser, context, page, logs };
}
async function waitLoaded(page) {
  await page.waitForFunction(() => document.querySelector('.ssg-root') && !document.querySelector('.ssg-root--loading'), null, { timeout: 15000 });
  await page.waitForTimeout(300);
}
async function pageInfo(page) {
  return page.evaluate(() => window.__pg1.grid.current.getPageInfo());
}
async function visibleRows(page) {
  // 中央ペインの行の aria-rowindex と受注番号
  return page.evaluate(() => {
    const rows = [...document.querySelectorAll('[role="row"][aria-rowindex]')];
    const out = [];
    for (const r of rows) {
      const idx = r.getAttribute('aria-rowindex');
      const text = r.textContent;
      out.push({ idx: Number(idx), key: r.getAttribute('data-row-key'), text: text.slice(0, 60) });
    }
    return out;
  });
}
async function cellBox(page, rowKey, colKey) {
  return page.evaluate(([rk, ck]) => {
    const el = document.querySelector(`[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`) || document.querySelector(`[data-row-key="${rk}"][data-ssg-col-key="${ck}"]`);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height };
  }, [rowKey, colKey]);
}
module.exports = { open, waitLoaded, pageInfo, visibleRows, cellBox, SHOTS };
// 行を見える所へ出してからセルの中心を返す(全ページの通し番号で scrollToRow)
async function visibleCell(page, rowKey, colKey) {
  await page.evaluate((rk) => { const g = window.__pg1.grid.current; const i = g.getViewRowIndex(rk); if (i >= 0) g.scrollToRow(i, { align: 'center' }); }, rowKey);
  await page.waitForTimeout(150);
  const b = await cellBox(page, rowKey, colKey);
  if (!b) return null;
  const hit = await page.evaluate(([x, y, rk]) => { const e = document.elementFromPoint(x, y); return e?.closest('[role=row]')?.getAttribute('data-row-key') === rk; }, [b.x, b.y, rowKey]);
  if (!hit) throw new Error('cell not hittable ' + rowKey + ' ' + colKey);
  return b;
}
module.exports.visibleCell = visibleCell;
