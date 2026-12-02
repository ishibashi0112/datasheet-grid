const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.resolve(__dirname, '../../shots');
const BASE = process.env.BASE || 'http://localhost:5641/';

async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1400, height: 900 },
    deviceScaleFactor: opts.dsf || 1,
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    ...(opts.context || {}),
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE.replace(/\/$/, '') });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(BASE + (opts.query || ''));
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(400);
  return { browser, context, page, logs };
}

const shot = (page, name, clip) => page.screenshot({ path: path.join(SHOTS, name + '.png'), ...(clip ? { clip } : {}) });

// アプリの状態を読む
const app = (page, fn, arg) => page.evaluate(fn, arg);
const changes = (page) =>
  page.evaluate(() => {
    const c = window.__app.grid().getChanges();
    return {
      rowCount: c.rowCount,
      cellCount: c.cellCount,
      addedCount: c.addedCount,
      removedCount: c.removedCount,
      added: (c.added || []).map((a) => ({ key: a.rowKey, orderNo: a.row.orderNo, customer: a.row.customer, staff: a.row.staff, productCode: a.row.productCode, qty: a.row.qty, dueDate: a.row.dueDate, status: a.row.status, note: a.row.note })),
      rows: c.rows.map((r) => ({ key: r.rowKey, orderNo: r.row.orderNo, cols: r.columnKeys })),
      removed: (c.removed || []).map((r) => ({ key: r.rowKey, orderNo: r.row.orderNo })),
    };
  });
const rowsInfo = (page) => page.evaluate(() => {
  const rs = window.__app.rows();
  return { length: rs.length, last: rs.slice(-3).map((r) => ({ id: r.id, orderNo: r.orderNo, customer: r.customer, qty: r.qty, productCode: r.productCode })) };
});

// 見えている本体の行(DOM)を行番号と一緒に
const domRows = (page) =>
  page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.ssg-body-row').forEach((row) => {
      out.push({ key: row.getAttribute('data-row-key'), idx: row.getAttribute('aria-rowindex'), cls: row.className, newRow: row.getAttribute('data-ssg-new-row'), pane: row.getAttribute('data-pane'), text: row.innerText.replace(/\s+/g, ' ').slice(0, 120) });
    });
    return out;
  });

module.exports = { open, shot, app, changes, rowsInfo, domRows, SHOTS, BASE };

const NEW = '__ssg_new_row__';
const cellSel = (rowKey, colKey) => rowKey === NEW ? `.ssg-body-row--new [data-ssg-col-key="${colKey}"]` : `.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`;
async function clickCell(page, rowKey, colKey, opts) {
  if (rowKey !== NEW && (await page.locator(cellSel(rowKey, colKey)).count()) === 0) {
    await page.evaluate(([k, c]) => window.__app.grid().revealRow(k, { columnKey: c }), [rowKey, colKey]);
    await page.waitForTimeout(250);
  }
  const el = page.locator(cellSel(rowKey, colKey)).first();
  await el.scrollIntoViewIfNeeded();
  const box = await el.boundingBox();
  if (!box) throw new Error('no cell ' + rowKey + ' ' + colKey);
  const mods = (opts && opts.modifiers) || [];
  for (const m of mods) await page.keyboard.down(m);
  const { modifiers, ...rest } = opts || {};
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, rest);
  for (const m of mods) await page.keyboard.up(m);
  await page.waitForTimeout(120);
}
const newRowState = (page) => page.evaluate(() => {
  const r = document.querySelector('.ssg-body-row--new');
  if (!r) return null;
  const hdr = r.querySelector('.ssg-row-header-cell--new');
  return { key: r.getAttribute('data-row-key'), state: r.getAttribute('data-ssg-new-row'), header: hdr ? hdr.textContent : null, headerLabel: hdr ? hdr.getAttribute('aria-label') : null };
});
const active = (page) => page.evaluate(() => {
  const a = document.querySelector('[id$="-active-cell"]');
  if (!a) return null;
  const row = a.closest('.ssg-body-row');
  return { rowKey: row && row.getAttribute('data-row-key'), col: a.getAttribute('data-ssg-col-key') };
});
const editorOpen = (page) => page.evaluate(() => !!document.querySelector('.ssg-cell-editor input, .ssg-cell-editor textarea, .ssg-cell-editor select'));
const bottomBar = (page) => page.evaluate(() => { const b = document.querySelector('.ssg-bottom-bar, [class*="bottom-bar"]'); return b ? b.innerText.replace(/\s+/g, ' ') : null; });
module.exports.NEW = NEW;
module.exports.cellSel = cellSel;
module.exports.clickCell = clickCell;
module.exports.newRowState = newRowState;
module.exports.active = active;
module.exports.editorOpen = editorOpen;
module.exports.bottomBar = bottomBar;
const geo = (page) => page.evaluate(() => {
  const nr = [...document.querySelectorAll('.ssg-body-row--new')].map((r) => r.getBoundingClientRect()).map((b) => ({ top: Math.round(b.top), bottom: Math.round(b.bottom) }));
  const tr = document.querySelector('.ssg-total-row, [class*="total-row"]');
  const tb = tr ? tr.getBoundingClientRect() : null;
  const sc = document.querySelector('.ssg-scroll, .ssg-body-scroll, [class*="scroll-container"]');
  const ae = document.activeElement;
  return { newRow: nr[0] || null, total: tb ? { top: Math.round(tb.top), bottom: Math.round(tb.bottom), cls: tr.className } : null, activeEl: ae ? (ae.tagName + '.' + String(ae.className).slice(0, 40) + (ae.getAttribute('data-testid') ? '#' + ae.getAttribute('data-testid') : '')) : null };
});
module.exports.geo = geo;
// 入力行に 1 行ぶん打つ(得意先コード, 品番, 品名, 数量, 単価)→ Enter で行に
async function addOrder(page, { customer, code, name, qty, price, enter = true }) {
  await page.click('[data-testid=add]');
  await page.waitForTimeout(250);
  await page.keyboard.type(customer); await page.waitForTimeout(350);
  await page.keyboard.press('Tab'); // → 担当
  await page.keyboard.press('Tab'); // → 品番
  await page.keyboard.type(code); await page.keyboard.press('Tab');
  await page.keyboard.press('F2'); await page.keyboard.type(name); await page.keyboard.press('Tab');
  await page.keyboard.type(String(qty)); await page.keyboard.press('Tab');
  await page.keyboard.type(String(price));
  if (enter) await page.keyboard.press('Enter');
  await page.waitForTimeout(250);
}
async function checkRow(page, rowKey) {
  if ((await page.locator(`.ssg-body-row[data-row-key="${rowKey}"] .ssg-row-checkbox`).count()) === 0) {
    await page.evaluate((k) => window.__app.grid().revealRow(k), rowKey);
    await page.waitForTimeout(250);
  }
  const el = page.locator(`.ssg-body-row[data-row-key="${rowKey}"] .ssg-row-checkbox`).first();
  await el.scrollIntoViewIfNeeded();
  await el.click();
  await page.waitForTimeout(100);
}
const serverState = (page) => page.evaluate(() => ({ calls: window.__server.calls, requests: window.__server.requests.map((r) => ({ ok: r.ok, insert: r.payload.insert.map((x) => x.orderNo + ':' + x.productCode + ':' + x.productName), update: r.payload.update.map((u) => u.id + ':' + u.columnKeys.join(',')), delete: r.payload.delete })) }));
module.exports.addOrder = addOrder;
module.exports.checkRow = checkRow;
module.exports.serverState = serverState;
