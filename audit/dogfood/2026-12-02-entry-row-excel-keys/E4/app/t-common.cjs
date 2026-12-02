const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5644/';
const SHOTS = __dirname + '/../shots/';
async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: opts.dsf || 1, ...(opts.context || {}) });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: URL.replace(/\/$/, '') });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(URL + (opts.query || ''));
  await page.waitForSelector('.ssg-body-row');
  await page.waitForTimeout(300);
  return { browser, context, page, logs };
}
async function changes(page) {
  return page.evaluate(() => {
    const c = window.__e4.grid().getChanges();
    return {
      rowCount: c.rowCount, cellCount: c.cellCount, addedCount: c.addedCount, removedCount: c.removedCount,
      added: (c.added || []).map((a) => ({ key: a.rowKey, row: a.row })),
      rows: c.rows.map((r) => ({ key: r.rowKey, cols: r.columnKeys, row: r.row })),
      removed: (c.removed || []).map((r) => ({ key: r.rowKey, row: r.row })),
    };
  });
}
async function active(page) {
  return page.evaluate(() => window.__e4.grid().getActiveCell());
}
async function rowsLen(page) { return page.evaluate(() => window.__e4.rows().length); }
async function lastRows(page, n = 3) { return page.evaluate((n) => window.__e4.rows().slice(-n), n); }
async function focusInfo(page) {
  return page.evaluate(() => {
    const a = document.activeElement;
    return a ? `${a.tagName}.${a.className}${a.getAttribute('aria-label') ? '[' + a.getAttribute('aria-label') + ']' : ''}${a.dataset && a.dataset.ssgImeInput !== undefined ? '[ime]' : ''}` : null;
  });
}
module.exports = { open, changes, active, rowsLen, lastRows, focusInfo, SHOTS, URL };
