const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.resolve(__dirname, '../../shots');

async function open(url, opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1400, height: 820 }, deviceScaleFactor: opts.dsf || 1 });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  const t0 = Date.now();
  await page.goto(url);
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForFunction(() => window.__e3 && window.__e3.grid());
  const loadMs = Date.now() - t0;
  return { browser, context, page, logs, loadMs };
}
const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, name) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const frames = (page, n = 2) => page.evaluate((n) => new Promise((res) => { let i = 0; const f = () => (++i >= n ? res() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const changes = (page) => page.evaluate(() => {
  const c = window.__e3.grid().getChanges();
  return { rowCount: c.rowCount, cellCount: c.cellCount, addedCount: c.addedCount, removedCount: c.removedCount,
    added: (c.added || []).map((a) => ({ k: a.rowKey, code: a.row.code, name: a.row.name, countQty: a.row.countQty })),
    rows: c.rows.map((r) => ({ k: r.rowKey, cols: r.columnKeys })),
    removed: (c.removed || []).map((r) => r.rowKey) };
});
module.exports = { open, shot, sleep, frames, changes, SHOTS };

const cell = (page, viewRow, colKey) => page.locator(`.ssg-body-row[data-row-index="${viewRow}"] [data-ssg-col-key="${colKey}"]`);
const newRowCell = (page, colKey) => page.locator(`[data-ssg-new-row] [data-ssg-col-key="${colKey}"]`);
const grid = (page, fn, arg) => page.evaluate(([src, arg]) => { const g = window.__e3.grid(); return (0, eval)(src)(g, arg); }, [fn.toString(), arg]);
module.exports.cell = cell;
module.exports.newRowCell = newRowCell;
module.exports.grid = grid;
