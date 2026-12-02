const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const BASE = process.env.BASE || 'http://127.0.0.1:5645';
const MIME = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml' };
// DIST=react-app/dist なら、ポートを使わずに page.route で dist を配る(http://e5.local/)
async function open(query = '', opts = {}) {
  const dist = opts.dist || process.env.DIST;
  const base = dist ? 'https://e5.local' : BASE;
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: opts.width || 1400, height: opts.height || 800 }, deviceScaleFactor: opts.dsf || 1, colorScheme: opts.colorScheme || 'light' });
  if (dist) {
    await context.route('https://e5.local/**', (route) => {
      const u = new URL(route.request().url());
      let p = path.join(__dirname, dist, u.pathname === '/' ? 'index.html' : u.pathname);
      if (!fs.existsSync(p)) p = path.join(__dirname, dist, 'index.html');
      route.fulfill({ status: 200, contentType: MIME[path.extname(p)] || 'application/octet-stream', body: fs.readFileSync(p) });
    });
  }
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => { if (!/\[vite\] connect/.test(m.text())) logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`));
  await page.goto(base + '/' + query);
  await page.waitForSelector('.ssg-body-row');
  await page.waitForTimeout(300);
  return { browser, context, page, logs };
}
const changes = (page) => page.evaluate(() => {
  const c = window.__e5.grid().getChanges();
  return { rowCount: c.rowCount, cellCount: c.cellCount, addedCount: c.addedCount, removedCount: c.removedCount,
    added: (c.added || []).map((a) => ({ key: a.rowKey, row: a.row })),
    rows: c.rows.map((r) => ({ key: r.rowKey, cols: r.columnKeys, row: r.row, original: r.original })),
    removed: (c.removed || []).map((r) => ({ key: r.rowKey, row: r.row })) };
});
const rowsLen = (page) => page.evaluate(() => window.__e5.rows().length);
const lastRows = (page, n = 3) => page.evaluate((n) => window.__e5.rows().slice(-n).map((r) => ({ ...r })), n);
module.exports = { open, changes, rowsLen, lastRows, BASE };
