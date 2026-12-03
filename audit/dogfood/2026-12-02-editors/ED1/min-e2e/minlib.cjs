const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const ROOT = path.join(__dirname, '..');
// v: 'cand' | '110', dist: 'dist-dev' | 'dist'
async function openMin(v, scenario, opts = {}) {
  const dist = path.join(ROOT, `min-${v}`, opts.dist || 'dist-dev');
  const origin = `https://min-${v}.test`;
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1000, height: 600 }, deviceScaleFactor: 1, locale: 'ja-JP', timezoneId: 'Asia/Tokyo', ...(opts.context || {}) });
  await context.route(`${origin}/**`, (route) => {
    const u = new URL(route.request().url());
    let p = decodeURIComponent(u.pathname);
    if (p === '/' || p === '') p = '/index.html';
    const f = path.join(dist, p);
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'nf' });
    const ct = f.endsWith('.js') ? 'text/javascript' : f.endsWith('.css') ? 'text/css' : f.endsWith('.html') ? 'text/html' : 'application/octet-stream';
    route.fulfill({ status: 200, contentType: ct, body: fs.readFileSync(f) });
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[console.${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(`${origin}/index.html?s=${scenario}${opts.query || ''}`);
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(300);
  return { browser, page, logs };
}
const cell = (rk, ck) => `[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`;
const val = (page, id, key) => page.evaluate(([id, key]) => window.__min.rows().find((r) => r.id === id)?.[key], [id, key]);
module.exports = { openMin, cell, val };
