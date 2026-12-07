const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3782';
const SHOTS = '/tmp/dogfood-mn/MN2/shots';

async function launch(opts = {}) {
  const browser = await chromium.launch();
  const mac = opts.mac;
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1280, height: 800 },
    deviceScaleFactor: opts.dpr || 1,
    hasTouch: !!opts.touch,
    isMobile: !!opts.mobile,
    userAgent: mac
      ? 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
      : opts.userAgent,
    locale: 'en-US',
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  if (mac) {
    await context.addInitScript(() => {
      Object.defineProperty(Navigator.prototype, 'platform', { get: () => 'MacIntel' });
      if ('userAgentData' in navigator) {
        Object.defineProperty(Navigator.prototype, 'userAgentData', {
          get: () => ({ platform: 'macOS', mobile: false, brands: [], getHighEntropyValues: async () => ({ platform: 'macOS' }) }),
        });
      }
    });
  }
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  return { browser, context, page, logs };
}

async function gotoGrid(page, path = '/orders') {
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(300);
}

/** bounding box of the cell (row: data row index among rendered; col by data-col-key or header title) */
async function cellBox(page, rowKey, colKey) {
  const loc = page.locator(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first();
  await loc.waitFor({ state: 'attached', timeout: 5000 });
  return loc.boundingBox();
}

async function menuItems(page) {
  return page.$$eval('[role="menu"] [role="menuitem"], [role="menu"] [role="separator"], [role="menu"] .ssg-menu-section-label', (els) =>
    els.map((e) => {
      if (e.getAttribute('role') === 'separator') return '---';
      if (e.getAttribute('role') !== 'menuitem') return `# ${e.textContent.trim()}`;
      const dis = e.getAttribute('aria-disabled') === 'true' || e.hasAttribute('disabled');
      const ks = e.getAttribute('aria-keyshortcuts');
      const label = e.querySelector('.ssg-menu-label')?.textContent.trim() ?? e.textContent.trim();
      const sc = e.querySelector('.ssg-menu-shortcut')?.textContent.trim();
      return `${dis ? '(x) ' : ''}${label}${sc ? ` <${sc}>` : ''}${ks ? ` [${ks}]` : ''}${e.className.includes('danger') ? ' {danger}' : ''}`;
    }),
  );
}

module.exports = { launch, gotoGrid, cellBox, menuItems, BASE, SHOTS };

async function withMods(page, mods, fn) {
  for (const m of mods || []) await page.keyboard.down(m);
  try { return await fn(); } finally { for (const m of (mods || []).slice().reverse()) await page.keyboard.up(m); }
}
async function clickCell(page, rowKey, colKey, opts = {}) {
  const b = await cellBox(page, rowKey, colKey);
  const { modifiers, ...rest } = opts;
  await withMods(page, modifiers, () => page.mouse.click(b.x + Math.min(20, b.width / 2), b.y + b.height / 2, rest));
  return b;
}
async function clickAt(page, b, opts = {}) {
  const { modifiers, ...rest } = opts;
  await withMods(page, modifiers, () => page.mouse.click(b.x + 10, b.y + b.height / 2, rest));
}
async function rowHeaderBox(page, rowKey) {
  const loc = page.locator(`.ssg-body-row[data-row-key="${rowKey}"] .ssg-row-header-cell`).first();
  return loc.boundingBox();
}
async function clickMenuItem(page, label) {
  const item = page.locator('[role="menu"] [role="menuitem"]', { has: page.locator('.ssg-menu-label', { hasText: label }) }).first();
  const b = await item.boundingBox();
  await page.mouse.click(b.x + 30, b.y + b.height / 2);
}
const state = (page) => page.evaluate(() => { const h = window.__mn2.handle(); return { ...h.getState(), selection: h.getSelection(), activeCell: h.getActiveCell() }; });
const rows = (page) => page.evaluate(() => window.__mn2.rows());
const notes = (page) => page.evaluate(() => window.__mn2.notes());
const log = (page) => page.evaluate(() => ({ rowsChanges: window.__mn2.rowsChanges.length, notesChanges: window.__mn2.notesChanges.map((n) => n.change), own: window.__mn2.ownItems, toasts: window.__mn2.toasts }));
const clip = (page) => page.evaluate(() => navigator.clipboard.readText());
module.exports = Object.assign(module.exports, { clickAt, withMods, clickCell, rowHeaderBox, clickMenuItem, state, rows, notes, log, clip });
