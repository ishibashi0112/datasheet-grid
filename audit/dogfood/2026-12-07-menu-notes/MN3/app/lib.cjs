const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:5783/';

async function open(query = '', opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1400, height: 820 }, deviceScaleFactor: opts.dpr || 1, ...(opts.context || {}) });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(BASE).origin });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.addInitScript(() => {
    window.addEventListener('contextmenu', (e) => { window.__lastCtx = { prevented: e.defaultPrevented, t: e.target && e.target.className && e.target.className.toString().slice(0, 60) }; });
  });
  await page.goto(BASE + (query ? '?' + query : ''));
  await page.waitForFunction(() => window.__mn3 && window.__mn3.rows().length > 0, null, { timeout: 30000 });
  await page.waitForSelector('[role="row"][data-row-key] [role="gridcell"]', { timeout: 60000 });
  await page.waitForTimeout(opts.settle ?? 1200);
  return { browser, context, page, logs };
}

// 行のキーと列のキーでセルの要素を探す(中央のペイン優先)
async function cellBox(page, rowKey, colKey, retry = true) {
  const h = await page.evaluateHandle(([rk, ck]) => {
    const cells = [...document.querySelectorAll(`[role="row"][data-row-key="${CSS.escape(rk)}"] [role="gridcell"][data-ssg-col-key="${CSS.escape(ck)}"]`)];
    return cells[0] || null;
  }, [rowKey, colKey]);
  const el = h.asElement();
  if (!el) {
    if (retry) {
      await page.evaluate((rk) => { const g = window.__mn3.grid(); const i = g.getViewRowIndex(rk); if (i >= 0) g.scrollToRow(i, { align: 'center' }); }, rowKey);
      await page.waitForTimeout(400);
      return cellBox(page, rowKey, colKey, false);
    }
    throw new Error(`cell not found ${rowKey}/${colKey}`);
  }
  const b = await el.boundingBox();
  const vp = page.viewportSize();
  if (retry && (b.y < 150 || b.y + Math.min(b.height, 30) > vp.height - 40)) {
    await page.evaluate((rk) => { const g = window.__mn3.grid(); const i = g.getViewRowIndex(rk); if (i >= 0) g.scrollToRow(i, { align: 'center' }); }, rowKey);
    await page.waitForTimeout(400);
    return cellBox(page, rowKey, colKey, false);
  }
  return b;
}

async function menuItems(page) {
  return page.evaluate(() => {
    const menu = document.querySelector('[role="menu"]');
    if (!menu) return { none: true, nativeMenu: window.__lastCtx && !window.__lastCtx.prevented, lastCtx: window.__lastCtx };
    const items = [...menu.querySelectorAll('[role="menuitem"], [role="separator"], [role="presentation"], [role="menuitemradio"]')];
    return {
      name: menu.getAttribute('aria-label'),
      items: [...menu.children].flatMap((c) => [c, ...c.querySelectorAll('*')]).filter((el) => ['menuitem', 'separator', 'menuitemradio'].includes(el.getAttribute('role'))).map((el) => {
        if (el.getAttribute('role') === 'separator') return '---';
        const dis = el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('disabled');
        const ks = el.getAttribute('aria-keyshortcuts');
        return `${dis ? '(x) ' : ''}${el.textContent.trim()}${ks ? ` [${ks}]` : ''}${el.className.includes('danger') ? ' {danger}' : ''}`;
      }),
    };
  });
}

async function rclick(page, rowKey, colKey) {
  const b = await cellBox(page, rowKey, colKey);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' });
  await page.waitForTimeout(250);
}
async function click(page, rowKey, colKey, opts = {}) {
  const b = await cellBox(page, rowKey, colKey);
  if (opts.shift) await page.keyboard.down('Shift');
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, opts.button ? { button: opts.button } : {});
  if (opts.shift) await page.keyboard.up('Shift');
  await page.waitForTimeout(120);
}
async function rclickEl(page, selector) {
  const el = await page.$(selector);
  if (!el) return null;
  const b = await el.boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' });
  await page.waitForTimeout(250);
  return true;
}
async function rowHeaderBox(page, rowKey) {
  await cellBox(page, rowKey, 'memo');
  const h = await page.evaluateHandle((rk) => document.querySelector(`[role="row"][data-row-key="${CSS.escape(rk)}"] [role="rowheader"]`), rowKey);
  return h.asElement().boundingBox();
}
async function state(page) {
  return page.evaluate(() => {
    const g = window.__mn3.grid();
    return { sel: g.getState ? g.getState() : null };
  });
}
async function activeInfo(page) {
  return page.evaluate(() => {
    const a = document.activeElement;
    return { tag: a?.tagName, role: a?.getAttribute('role'), cls: a?.className?.toString().slice(0, 80), label: a?.getAttribute('aria-label'), ad: a?.getAttribute('aria-activedescendant') };
  });
}
async function closeMenu(page) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); }
module.exports = { rclickEl, open, cellBox, menuItems, BASE, rclick, click, rowHeaderBox, state, activeInfo, closeMenu };
