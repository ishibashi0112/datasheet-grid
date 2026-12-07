const { chromium } = require('/opt/node-tools/node_modules/playwright');
const BASE = process.env.BASE || 'http://localhost:5775/';
async function open(query = '', opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 800 }, deviceScaleFactor: opts.dsf || 1, colorScheme: opts.colorScheme || 'light', ...(opts.context || {}) });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(BASE + query);
  await page.waitForFunction(() => window.__grid && window.__grid.getRowCounts && window.__grid.getRowCounts().total > 0 && !document.querySelector('.ssg-root--loading'), null, { timeout: 30000 });
  await page.waitForTimeout(300);
  return { browser, context, page, logs };
}
const counts = (page) => page.evaluate(() => window.__grid.getRowCounts());
const filters = (page) => page.evaluate(() => window.__grid.getState().filters);
const activeEl = (page) => page.evaluate(() => { const a = document.activeElement; if (!a) return null; return { tag: a.tagName, cls: a.className, aria: a.getAttribute('aria-label'), val: a.value, key: a.closest('[data-ssg-header-filter-key]')?.getAttribute('data-ssg-header-filter-key') ?? null }; });
const activeCell = (page) => page.evaluate(() => { const a = window.__grid.getActiveCell(); if (!a) return null; const cols = window.__grid.getState().columns; return { row: a.row, col: a.col, rowKey: window.__grid.getRowKey(a.row) }; });
async function filterInput(page, key) { return page.locator(`.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"] .ssg-header-filter-input`).first(); }
module.exports = { activeCell, open, counts, filters, activeEl, filterInput, BASE };
