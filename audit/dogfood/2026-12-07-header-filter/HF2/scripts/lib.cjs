const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3772';

async function open(path, opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1280, height: 800 },
    deviceScaleFactor: opts.dpr || 1,
    hasTouch: !!opts.touch,
    isMobile: !!opts.mobile,
    colorScheme: opts.colorScheme || 'light',
    locale: opts.locale || 'en-US',
    timezoneId: opts.timezoneId,
  });
  if (opts.clipboard) await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  if (opts.init) await context.addInitScript(opts.init);
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`));
  if (path != null) {
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    await page.waitForSelector('.ssg-root');
    await page.waitForTimeout(500);
  }
  return { browser, context, page, logs };
}

async function counts(page) {
  return page.evaluate(() => window.__hf2.grid.getRowCounts());
}
async function filters(page) {
  return page.evaluate(() => window.__hf2.grid.getState().filters);
}
// compute expected count with a predicate evaluated in the page
async function expected(page, fnSrc) {
  return page.evaluate((src) => {
    const fn = new Function('r', 'return (' + src + ')(r)');
    return window.__hf2.rows().filter((r) => fn(r)).length;
  }, fnSrc);
}
function field(page, key) {
  return page.locator(`.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"]`).first();
}
async function settle(page) { await page.waitForTimeout(400); let last = -1; for (let i = 0; i < 20; i++) { await page.waitForTimeout(150); const c = (await counts(page)).shown; if (c === last) return c; last = c; } return last; }
module.exports = { settle, open, counts, filters, expected, field, BASE };
