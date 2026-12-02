const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3642';
const SHOTS = __dirname + '/../shots';

async function reset(failMode = 'never', delayMs = 800) {
  const r = await fetch(BASE + '/api/debug', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'reset', failMode, delayMs }) });
  return r.json();
}
async function debug(body) {
  const r = await fetch(BASE + '/api/debug', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return r.json();
}

async function open({ path = '/', mobile = false, colorScheme = 'light', scale = 1, viewport } = {}) {
  const browser = await chromium.launch();
  const ctxOpts = mobile
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: scale, hasTouch: true, isMobile: true, colorScheme }
    : { viewport: viewport || { width: 1280, height: 800 }, deviceScaleFactor: scale, colorScheme };
  const context = await browser.newContext(ctxOpts);
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push({ type: m.type(), text: m.text() }));
  page.on('pageerror', (e) => logs.push({ type: 'pageerror', text: String(e && e.stack || e) }));
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(300);
  return { browser, context, page, logs };
}

// Read state through the React fiber? No: use the grid DOM and the handle exposed by the app.
async function changes(page) {
  return page.evaluate(() => window.__grid?.getChanges());
}

function printLogs(logs, filter = () => true) {
  for (const l of logs.filter(filter)) console.log(`[console.${l.type}]`, l.text.slice(0, 600));
}

async function cellAt(page, rowText, colKey) {}

module.exports = { chromium, BASE, SHOTS, reset, debug, open, changes, printLogs };

async function state(page) {
  return page.evaluate(() => {
    const g = window.__grid;
    const ch = g.getChanges();
    const strip = (r) => r && { id: r.id, no: r.no, date: r.date, category: r.category, description: r.description, amount: r.amount, taxCode: r.taxCode, receipt: r.receipt, memo: r.memo };
    return {
      rowsLen: window.__rows.length,
      last: window.__rows.slice(-3).map(strip),
      changes: {
        rowCount: ch.rowCount, cellCount: ch.cellCount, addedCount: ch.addedCount, removedCount: ch.removedCount,
        rows: ch.rows.map((c) => ({ rowKey: c.rowKey, columnKeys: c.columnKeys, row: strip(c.row) })),
        added: (ch.added || []).map((a) => ({ rowKey: a.rowKey, row: strip(a.row) })),
        removed: (ch.removed || []).map((a) => ({ rowKey: a.rowKey, row: strip(a.row) })),
      },
      newRow: [...document.querySelectorAll('[data-ssg-new-row]')].map((r) => r.getAttribute('data-ssg-new-row'))[0] ?? null,
      bar: document.querySelector('.ssg-bar-chip--unsaved')?.textContent ?? null,
      active: (() => { const a = document.querySelector('[id$="-active-cell"]'); return a ? { row: a.closest('[role=row]')?.getAttribute('data-row-key'), col: a.getAttribute('data-ssg-col-key') } : null; })(),
      editing: !!document.querySelector('.ssg-cell-editor, .ssg-root input:not([type=checkbox]):not(.ssg-global-filter-input)'),
      focus: document.activeElement?.tagName + '.' + (document.activeElement?.className || '').toString().slice(0, 40),
    };
  });
}
function cell(page, rowKey, col) {
  return page.locator(`[role=row][data-row-key="${rowKey}"] [data-ssg-col-key="${col}"]`).first();
}
async function cellR(page, rowKey, col) {
  await page.evaluate(([k, c]) => window.__grid.revealRow(k, { columnKey: c }), [rowKey, col]);
  await page.waitForTimeout(150);
  return cell(page, rowKey, col);
}
module.exports.cellR = cellR;
const NEW = '__ssg_new_row__';
module.exports.state = state;
module.exports.cell = cell;
module.exports.NEW = NEW;

// Fill a whole new row via the keyboard, starting from focusNewRow (Date column).
async function addExpense(page, { date, cat, desc, amount, memo }, commit = 'Enter') {
  const k = page.keyboard;
  await page.evaluate(() => window.__grid.focusNewRow());
  if (date) { await k.type(date); }
  await k.press('Tab'); // -> category (closes date editor if open)
  if (cat) { await k.type(cat); await page.waitForTimeout(80); await k.press('Tab'); } else await k.press('Tab');
  if (desc) { await k.type(desc); }
  if (commit === 'Enter' && amount == null && !memo) { await k.press('Enter'); return; }
  await k.press('Tab');
  if (amount != null) await k.type(String(amount));
  if (commit === 'Enter' && !memo) { await k.press('Enter'); return; }
  await k.press('Tab'); await k.press('Tab'); await k.press('Tab');
  if (memo) { await k.press('F2'); await k.type(memo); }
  await k.press('Enter');
}
async function reveal(page, rowKey) {
  await page.evaluate((k) => window.__grid.revealRow(k), rowKey);
  await page.waitForTimeout(150);
}
async function selectRowCheckbox(page, rowKey) {
  await reveal(page, rowKey);
  await page.locator(`[role=row][data-row-key="${rowKey}"] .ssg-row-checkbox`).first().click();
}
module.exports.addExpense = addExpense;
module.exports.selectRowCheckbox = selectRowCheckbox;
module.exports.reveal = reveal;
