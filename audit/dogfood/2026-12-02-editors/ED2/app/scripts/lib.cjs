const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3652';

async function open(path = '/', opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1280, height: 800 },
    deviceScaleFactor: opts.dsf || 1,
    hasTouch: !!opts.touch,
    isMobile: !!opts.mobile,
    colorScheme: opts.colorScheme || 'light',
    locale: 'en-US',
    timezoneId: 'Asia/Tokyo',
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => {
    const t = m.text();
    if (t.includes('React DevTools') || t.includes('[HMR]') || t.includes('[Fast Refresh]')) return;
    logs.push(`[${m.type()}] ${t}`);
  });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  if (!opts.noReset) await page.request.delete(BASE + '/api/log');
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(400);
  return { browser, context, page, logs };
}

async function cell(page, rowKey, colKey) {
  const loc = page.locator(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first();
  const inView = await loc.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const g = el.closest('[role="grid"]').getBoundingClientRect();
    return r.left >= g.left - 1 && r.right <= g.right + 1 && r.top >= g.top && r.bottom <= g.bottom;
  }).catch(() => false);
  if (!inView) {
    await page.evaluate(([k, c]) => window.__grid.revealRow(k, { columnKey: c }), [rowKey, colKey]);
    await page.waitForTimeout(250);
  }
  return loc;
}
async function row(page, id) {
  return page.evaluate((id) => window.__rows.find((r) => r.id === id), id);
}
async function editorInfo(page) {
  return page.evaluate(() => {
    const a = document.activeElement;
    return a ? { tag: a.tagName, type: a.getAttribute('type'), value: a.value, role: a.getAttribute('role'), cls: a.className, inputmode: a.getAttribute('inputmode') } : null;
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = { open, cell, row, editorInfo, sleep, BASE };
