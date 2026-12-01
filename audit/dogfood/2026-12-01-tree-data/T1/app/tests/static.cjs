// ポートを使わずに、ビルドしたファイルを Playwright の route で配る
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const T1 = path.resolve(__dirname, '../..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
async function openStatic(app, dist, query = '', opts = {}) {
  const dir = path.join(T1, app, dist);
  const browser = opts.browser || (await chromium.launch());
  const context = await browser.newContext({ viewport: opts.viewport || { width: 900, height: 700 }, deviceScaleFactor: 1 });
  await context.route('http://local.test/**', (route) => {
    const u = new URL(route.request().url());
    let p = decodeURIComponent(u.pathname);
    if (p === '/' || p === '') p = '/index.html';
    const f = path.join(dir, p);
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
    route.fulfill({ status: 200, contentType: types[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => { if (m.type() !== 'debug' && !/React DevTools/.test(m.text())) logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto('http://local.test/index.html' + query);
  await page.waitForSelector('.ssg-body-row', { timeout: 15000 });
  await page.waitForTimeout(300);
  return { browser, context, page, logs };
}
module.exports = { openStatic };
