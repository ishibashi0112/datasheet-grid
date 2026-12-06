const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.resolve(__dirname, '../../shots');
const BASE = process.env.BASE || 'http://localhost:5761/';

async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: opts.width || 1400, height: opts.height || 900 }, deviceScaleFactor: opts.dsf || 1 });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  if (opts.dist) {
    const fs = require('fs');
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
    await context.route('http://localhost:5761/**', (route) => {
      const u = new URL(route.request().url());
      let f = path.join(opts.dist, decodeURIComponent(u.pathname));
      if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(opts.dist, 'index.html');
      route.fulfill({ status: 200, body: fs.readFileSync(f), contentType: types[path.extname(f)] || 'application/octet-stream' });
    });
  }
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(BASE + (opts.query || ''));
  await page.waitForFunction(() => window.__rows && window.__rows().length > 0 && !document.querySelector('.ssg-root--loading'), null, { timeout: 20000 });
  await page.waitForTimeout(300);
  return { browser, context, page, logs };
}

async function shot(page, name, clip) {
  const p = path.join(SHOTS, name + '.png');
  await page.screenshot({ path: p, clip });
  return p;
}

// セル要素の矩形(row-key と col-key で)
async function cellBox(page, rowKey, colKey) {
  return page.evaluate(({ rowKey, colKey }) => {
    const els = [...document.querySelectorAll(`[data-row-key="${rowKey}"] [data-col-key="${colKey}"], [data-row-key="${rowKey}"][data-col-key="${colKey}"]`)];
    return els.map((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cls: el.className }; });
  }, { rowKey, colKey });
}

async function state(page) {
  return page.evaluate(() => {
    const g = window.__grid;
    const ac = g.getActiveCell();
    const sel = g.getSelection();
    return { active: ac, activeKey: ac ? g.getRowKey(ac.row) : null, sel };
  });
}

module.exports = { open, shot, cellBox, state, SHOTS, BASE };

// 行キーと列キーの点(列見出しの x と、行見出しの y)
async function pt(page, rowKey, colKey, fy = 0.5, fx = 0.5) {
  return page.evaluate(({ rowKey, colKey, fy, fx }) => {
    const h = document.querySelector(`[role=columnheader][data-ssg-col-key="${colKey}"]`).getBoundingClientRect();
    const rh = document.querySelector(`.ssg-body-row[data-row-key="${rowKey}"] [role=rowheader]`);
    if (!rh) return null;
    const r = rh.getBoundingClientRect();
    return { x: h.x + h.width * fx, y: r.y + r.height * fy };
  }, { rowKey, colKey, fy, fx });
}
async function hit(page, x, y) {
  return page.evaluate(({ x, y }) => {
    const el = document.elementFromPoint(x, y);
    const cell = el && el.closest('[role=gridcell],[role=rowheader],[role=columnheader]');
    const row = cell && cell.closest('[data-row-key]');
    return { tag: el && el.tagName, cls: el && String(el.className).slice(0, 80), cellCol: cell && cell.getAttribute('data-ssg-col-key'), rowKey: row && row.getAttribute('data-row-key'), rs: cell && cell.getAttribute('data-ssg-row-span') };
  }, { x, y });
}
async function rowKeyAt(page, viewRow) {
  return page.evaluate((i) => window.__grid.getRowKey(i), viewRow);
}
module.exports.pt = pt;
module.exports.hit = hit;
module.exports.rowKeyAt = rowKeyAt;
async function clickCell(page, rk, ck, mods = [], fy = 0.5) {
  const vi = await page.evaluate((rk) => window.__grid.getViewRowIndex(rk), rk);
  let p = await pt(page, rk, ck, fy);
  const vb = await page.evaluate(() => { const hs = document.querySelector('[role=columnheader][data-ssg-col-key]').getBoundingClientRect(); const bb = document.querySelector('.ssg-bottom-bar, [class*=bottom-bar]'); return { top: hs.bottom, bottom: bb ? bb.getBoundingClientRect().top : innerHeight }; });
  if (!p || p.y < vb.top + 2 || p.y > vb.bottom - 2) { await page.evaluate((vi) => window.__grid.scrollToRow(vi, { align: 'center' }), vi); await page.waitForTimeout(250); p = await pt(page, rk, ck, fy); }
  for (const m of mods) await page.keyboard.down(m);
  await page.mouse.click(p.x, p.y);
  for (const m of [...mods].reverse()) await page.keyboard.up(m);
  await page.waitForTimeout(120);
}
async function logSince(page, n) {
  return page.evaluate((n) => {
    const rows = window.__rows();
    const entries = window.__rowsChangeLog.slice(n);
    return entries.map((e) => ({ n: e.changed.length, fields: [...new Set(e.changed.flatMap((c) => Object.keys(c.fields)))], sample: e.changed.slice(0, 3).map((c) => ({ id: c.id, f: c.fields })), ids: e.changed.map((c) => c.id) }));
  }, n);
}
async function logLen(page) { return page.evaluate(() => window.__rowsChangeLog.length); }
module.exports.clickCell = clickCell;
module.exports.logSince = logSince;
module.exports.logLen = logLen;
