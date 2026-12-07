const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:5784/';
async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1400, height: 900 }, deviceScaleFactor: opts.dsf || 1, ...(opts.context || {}) });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE.replace(/\/$/, '') });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => { if (m.type() !== 'debug') logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(BASE + (opts.query || ''));
  await page.waitForSelector('[role="grid"]');
  if (opts.noFail !== false) await page.evaluate(() => { window.__app.serverControls.failRate = 0; });
  return { browser, context, page, logs };
}
// 行キーと列キーでセルの中心を返す
async function cellCenter(page, rowKey, colKey) {
  const box = await page.evaluate(([rowKey, colKey]) => {
    const el = document.querySelector(`[role="row"][data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, left: r.left, top: r.top, right: r.right, bottom: r.bottom };
  }, [String(rowKey), colKey]);
  if (!box) throw new Error(`cell not found ${rowKey}/${colKey}`);
  return box;
}
async function rowHeaderCenter(page, rowKey) {
  return page.evaluate((rowKey) => {
    const row = document.querySelector(`[role="row"][data-row-key="${rowKey}"][data-pane="left"]`);
    const el = row && (row.querySelector('[role="rowheader"]') || row.querySelector('.ssg-row-header-cell'));
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, String(rowKey));
}
async function waitLoaded(page, timeout = 10000) {
  const t0 = Date.now();
  await page.waitForTimeout(50);
  while (Date.now() - t0 < timeout) {
    const loading = await page.evaluate(() => window.__app?.gridRef.current?.getRowCounts().loading);
    if (loading === false) return true;
    await page.waitForTimeout(100);
  }
  return false;
}
async function menuItems(page) {
  return page.evaluate(() => {
    const menu = document.querySelector('[role="menu"]');
    if (!menu) return null;
    const out = [];
    for (const el of menu.querySelectorAll('*')) {
      const role = el.getAttribute('role');
      if (role === 'separator') out.push('---');
      else if (role === 'menuitem' || role === 'menuitemradio') {
        const sc = el.getAttribute('aria-keyshortcuts');
        const dis = el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('disabled');
        out.push(`${el.textContent.trim()}${sc ? ` [${sc}]` : ''}${dis ? ' (押せない)' : ''}${el.classList.contains('ssg-menu-item--danger') ? ' (赤)' : ''}`);
      }
    }
    return out;
  });
}
async function clickMenu(page, name) {
  await page.getByRole('menuitem', { name, exact: true }).click();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = { open, cellCenter, rowHeaderCenter, waitLoaded, menuItems, clickMenu, sleep, BASE };
