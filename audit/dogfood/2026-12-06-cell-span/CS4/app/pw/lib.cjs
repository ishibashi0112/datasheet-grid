const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:5764/';

async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1400, height: 1000 }, deviceScaleFactor: opts.dsf || 1 });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE.replace(/\/$/, '') });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(BASE + (opts.query || ''));
  await page.waitForFunction(() => window.__app && window.__app.rows().length > 0);
  await page.waitForTimeout(300);
  return { browser, context, page, logs };
}

// 主の表の中のセルの要素(行のキー × 列のキー)の位置
async function cellBox(page, rowKey, colKey, gridSel = '.invoice-grid') {
  return page.evaluate(({ rowKey, colKey, gridSel }) => {
    const root = document.querySelector(gridSel);
    const cells = [...root.querySelectorAll(`[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`)];
    const el = cells[0];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, cls: el.className, rs: el.getAttribute('aria-rowspan'), cs: el.getAttribute('aria-colspan') };
  }, { rowKey, colKey, gridSel });
}

async function activeInfo(page) {
  return page.evaluate(() => {
    const g = window.__app.grid();
    const sel = g.getSelection ? g.getSelection() : null;
    const active = g.getActiveCell ? g.getActiveCell() : null;
    return { active, sel };
  });
}

module.exports = { open, cellBox, activeInfo, BASE };

// 行を表の真ん中へ見せてから、セルの箱を返す
async function showCell(page, rowKey, colKey, align = 'center') {
  await page.evaluate(({ rowKey, align }) => {
    const g = window.__app.grid();
    const i = g.getViewRowIndex(rowKey);
    g.scrollToRow(i, { align });
  }, { rowKey, align });
  await page.waitForTimeout(250);
  return module.exports.cellBox(page, rowKey, colKey);
}
const hitAt = (page, x, y) => page.evaluate(({ x, y }) => { const el = document.elementFromPoint(x, y); const cell = el?.closest('.ssg-body-cell'); return { el: String(el?.className).slice(0, 50), col: cell?.getAttribute('data-ssg-col-key'), row: cell?.closest('[data-row-key]')?.getAttribute('data-row-key') }; }, { x, y });
const state = (page) => page.evaluate(() => { const g = window.__app.grid(); return { active: g.getActiveCell(), range: g.getSelection()?.range, calls: window.__app.rowsChangeLog.length }; });
const rowsOf = (page, prefix) => page.evaluate((prefix) => window.__app.rows().filter((r) => r.id.startsWith(prefix)).map((r) => `${r.id}|${r.customer}|${r.itemCode}|${r.qty}|${r.unit}|${r.unitPrice}`), prefix);
const clearLog = (page) => page.evaluate(() => { window.__app.rowsChangeLog.length = 0; window.__app.pasteSkipped.length = 0; });
const lastLog = (page) => page.evaluate(() => ({ calls: window.__app.rowsChangeLog.map((e) => e.changed), skipped: window.__app.pasteSkipped.map((p) => p.cells.map((c) => `${c.rowKey}:${c.columnKey}:${c.reason}:${JSON.stringify(c.text)}`)) }));
const readClipboard = (page) => page.evaluate(async () => {
  const items = await navigator.clipboard.read();
  const out = {};
  for (const item of items) for (const type of item.types) out[type] = await (await item.getType(type)).text();
  return out;
});
Object.assign(module.exports, { showCell, hitAt, state, rowsOf, clearLog, lastLog, readClipboard });
async function shiftClick(page, x, y) { await page.keyboard.down('Shift'); await page.mouse.click(x, y); await page.keyboard.up('Shift'); await page.waitForTimeout(150); }
module.exports.shiftClick = shiftClick;
