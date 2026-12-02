const L = require('./lib.cjs');
async function openMin(query, opts = {}) {
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 1, locale: 'ja-JP', timezoneId: 'Asia/Tokyo', ...opts });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: L.BASE.replace(/\/$/, '') });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(L.BASE + 'min.html?' + query);
  await page.waitForSelector('.ssg-root'); await page.waitForTimeout(300);
  return { browser, context, page, logs };
}
const activeMin = (page) => page.evaluate(() => { const a = document.querySelector('[id$="-active-cell"]'); const r = a && a.closest('.ssg-body-row'); return a ? { row: r.getAttribute('data-row-key'), newRow: r.getAttribute('data-ssg-new-row'), col: a.getAttribute('data-ssg-col-key') } : null; });
const focusMin = (page) => page.evaluate(() => { const a = document.activeElement; return a ? a.tagName + '.' + a.className : null; });
const cnt = (page) => page.evaluate(() => window.__min.rows().length);
module.exports = { openMin, activeMin, focusMin, cnt };
