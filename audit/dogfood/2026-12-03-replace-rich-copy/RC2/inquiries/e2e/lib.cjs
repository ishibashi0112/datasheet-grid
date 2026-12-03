const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.resolve(__dirname, '../../shots');
const BASE = process.env.BASE || 'http://localhost:3662';

async function open(urlPath = '/', opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1400, height: 900 },
    deviceScaleFactor: opts.dsf || 1,
    hasTouch: !!opts.mobile,
    isMobile: !!opts.mobile,
    colorScheme: opts.colorScheme || 'light',
    ...(opts.context || {}),
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (msg) => logs.push(`[${msg.type()}] ${msg.text()}`));
  page.on('pageerror', (err) => logs.push(`[pageerror] ${err.message}`));
  await page.goto(BASE + urlPath, { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(500);
  return { browser, context, page, logs };
}

const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(SHOTS, name), ...opts });

// click a cell by row id and column key
async function cellLocator(page, rowId, colKey) {
  return page.locator(`[data-row-key="${rowId}"] [data-ssg-col-key="${colKey}"]`).first();
}

module.exports = { open, shot, SHOTS, BASE, cellLocator };

const F = {
  bar: '.ssg-find-bar',
  query: '.ssg-find-bar input[aria-label="Search text"]',
  repl: '.ssg-find-bar input[aria-label="Replacement text"]',
  count: '.ssg-find-bar-count',
  msg: '.ssg-find-bar-message',
  check: '.ssg-find-bar-check input[type="checkbox"]',
  toggle: '.ssg-find-bar-toggle',
};
async function btn(page, text) {
  return page.locator('.ssg-find-bar button', { hasText: new RegExp(`^${text}$`) }).first();
}
async function findState(page) {
  return page.evaluate(() => {
    const q = (s) => document.querySelector(s);
    const bar = q('.ssg-find-bar');
    if (!bar) return null;
    return {
      query: q('.ssg-find-bar input[aria-label="Search text"]')?.value,
      count: q('.ssg-find-bar-count')?.textContent,
      msg: q('.ssg-find-bar-message')?.textContent,
      replaceOpen: !!q('.ssg-find-bar input[aria-label="Replacement text"]') || !!q('.ssg-find-bar-toggle[aria-expanded="true"]'),
      inSel: q('.ssg-find-bar-check input')?.checked,
      active: document.activeElement?.getAttribute('aria-label') || document.activeElement?.className,
    };
  });
}
async function waitCount(page, timeout = 5000) {
  await page.waitForFunction(() => {
    const t = document.querySelector('.ssg-find-bar-count')?.textContent || '';
    return t && !/Search/.test(t);
  }, null, { timeout }).catch(() => {});
}
async function resetServer(base) {
  await fetch((base || BASE) + '/api/inquiries', { method: 'DELETE' });
}
async function serverRows(base) {
  return (await (await fetch((base || BASE) + '/api/inquiries')).json()).rows;
}
async function serverLog(base) {
  return (await (await fetch((base || BASE) + '/api/inquiries/log')).json()).log;
}
async function appState(page) {
  return page.evaluate(() => {
    const h = window.__rc2.handle();
    const ch = h.getChanges();
    return {
      unsavedRows: ch.rowCount,
      unsavedCells: ch.cellCount,
      changes: ch.rows.map((r) => ({ id: r.rowKey, cols: r.columnKeys, row: r.row, original: r.original })),
      rowsChanges: window.__rc2.rowsChanges,
      sent: window.__rc2.sent,
      refreshes: window.__rc2.refreshes,
    };
  });
}
const CJK = /[　-〿぀-ヿ一-鿿＀-￯]/;
async function scanJapaneseUi(page) {
  return page.evaluate((src) => {
    const re = new RegExp(src);
    const hits = [];
    for (const el of document.querySelectorAll('*')) {
      for (const attr of ['aria-label', 'title', 'placeholder', 'data-ssg-tooltip', 'aria-description', 'aria-roledescription', 'aria-valuetext']) {
        const v = el.getAttribute(attr);
        if (v && re.test(v)) hits.push(`${el.tagName.toLowerCase()}.${el.className}[${attr}]=${v}`);
      }
    }
    // text of grid chrome (not data cells)
    const chrome = document.querySelectorAll('.ssg-find-bar, .ssg-top-bar, .ssg-bottom-bar, [class*="ssg-bar"], [role="status"], [aria-live], .ssg-tooltip, [role="tooltip"], [role="menu"], [role="dialog"]');
    for (const el of chrome) {
      if (el.closest('.ssg-body-cell')) continue;
      const t = el.textContent || '';
      if (re.test(t)) hits.push(`TEXT ${el.className || el.getAttribute('role')}: ${t.slice(0, 120)}`);
    }
    return [...new Set(hits)];
  }, CJK.source);
}
module.exports.F = F; module.exports.btn = btn; module.exports.findState = findState; module.exports.waitCount = waitCount;
module.exports.resetServer = resetServer; module.exports.serverRows = serverRows; module.exports.serverLog = serverLog;
module.exports.appState = appState; module.exports.scanJapaneseUi = scanJapaneseUi;
