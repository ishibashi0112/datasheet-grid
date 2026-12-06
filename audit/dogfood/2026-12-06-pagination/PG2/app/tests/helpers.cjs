const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.resolve(__dirname, '../../shots');
const BASE = process.env.BASE || 'http://localhost:3682';

async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1280, height: 800 },
    deviceScaleFactor: opts.dsf || 1,
    hasTouch: !!opts.hasTouch,
    isMobile: !!opts.isMobile,
    colorScheme: opts.colorScheme || 'light',
    locale: 'en-US',
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  return { browser, context, page, logs };
}

async function shot(page, name, opts = {}) {
  const p = path.join(SHOTS, name);
  await page.screenshot({ path: p, ...opts });
  return p;
}

function interesting(logs) {
  return logs.filter((l) => !/Download the React DevTools|\[HMR\]|\[Fast Refresh\]|Turbopack/.test(l));
}

module.exports = { open, shot, BASE, interesting, SHOTS };

async function cellBox(page, rowKey, colKey, handle = process.env.H || '__grid') {
  const sel = `[role="row"][data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`;
  if ((await page.locator(sel).count()) === 0) {
    await page.evaluate(({ rowKey, handle }) => {
      const g = window[handle];
      const i = g.getViewRowIndex(rowKey);
      if (i >= 0) g.scrollToRow(i);
    }, { rowKey, handle });
    await page.waitForTimeout(250);
  }
  const el = page.locator(sel).first();
  return el.boundingBox({ timeout: 5000 });
}
async function clickCell(page, rowKey, colKey, opts = {}) {
  const b = await cellBox(page, rowKey, colKey);
  if (!b) throw new Error(`cell not visible ${rowKey}/${colKey}`);
  const mods = opts.modifiers || [];
  for (const m of mods) await page.keyboard.down(m);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { clickCount: opts.clickCount || 1 });
  for (const m of mods) await page.keyboard.up(m);
}
async function state(page) {
  return page.evaluate(() => {
    const g = window.__grid;
    const rows = [...document.querySelectorAll('[role="row"][data-row-key]')];
    const keys = [...new Set(rows.map((r) => r.getAttribute('data-row-key')))];
    const idx = [...new Set(rows.map((r) => Number(r.getAttribute('aria-rowindex'))))].sort((a, b) => a - b);
    return {
      url: location.search,
      pageInfo: g?.getPageInfo(),
      sel: g?.getSelection?.(),
      active: g?.getActiveCell?.(),
      rowKeysShown: [keys[0], keys[keys.length - 1], keys.length],
      ariaIdx: [idx[0], idx[idx.length - 1]],
      range: document.querySelector('.ssg-pager-range')?.textContent,
      pageChanges: window.__log?.pageChanges.length,
    };
  });
}
module.exports.cellBox = cellBox;
module.exports.clickCell = clickCell;
module.exports.state = state;
