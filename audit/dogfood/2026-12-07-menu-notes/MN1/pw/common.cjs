const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:5781/';
async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1440, height: 800 }, deviceScaleFactor: opts.dsf || 1, locale: 'ja-JP', ...(opts.context || {}) });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const consoleMsgs = [];
  page.on('console', (m) => consoleMsgs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => consoleMsgs.push(`[pageerror] ${e.message}`));
  await page.goto(BASE + (opts.query || ''));
  await page.waitForFunction(() => window.__mn1 && window.__mn1.rows().length > 0, null, { timeout: 15000 });
  // メモの読み込みを待つ
  await page.waitForFunction(() => window.__mn1.notes().length > 0, null, { timeout: 15000 });
  await page.waitForTimeout(300);
  return { browser, context, page, consoleMsgs };
}
// 表のセルを探す(行のキーと列のキー)
async function cellBox(page, rowKey, colKey, grid = '[aria-label="部品の在庫"]') {
  const loc = page.locator(`${grid} [data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first();
  return loc.boundingBox();
}
module.exports = { visibleRowKeys, bar, open, cellBox, BASE };
async function menuItems(page) {
  return page.evaluate(() => {
    const menu = document.querySelector('[role="menu"]');
    if (!menu) return null;
    return [...menu.children].map((el) => {
      const role = el.getAttribute('role');
      if (role === 'separator') return '----';
      const label = el.querySelector('.ssg-menu-label')?.textContent ?? el.textContent;
      const sc = el.querySelector('.ssg-menu-shortcut')?.textContent;
      return `${label.trim()}${sc ? ` <${sc}>` : ''}${el.getAttribute('aria-disabled') === 'true' || el.hasAttribute('disabled') ? ' [押せない]' : ''}${el.getAttribute('aria-keyshortcuts') ? ` {${el.getAttribute('aria-keyshortcuts')}}` : ''}${el.className.includes('danger') ? ' (赤)' : ''}`;
    });
  });
}
async function rightClick(page, rowKey, colKey, grid) {
  const b = await cellBox(page, rowKey, colKey, grid);
  if (!b) throw new Error(`セルが見つからない ${rowKey}/${colKey}`);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' });
  await page.waitForTimeout(250);
  return b;
}
async function click(page, rowKey, colKey, opts = {}, grid) {
  const b = await cellBox(page, rowKey, colKey, grid);
  if (!b) throw new Error(`セルが見つからない ${rowKey}/${colKey}`);
  if (opts.shift) await page.keyboard.down('Shift');
  if (opts.ctrl) await page.keyboard.down('Control');
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, opts.mouse || {});
  if (opts.shift) await page.keyboard.up('Shift');
  if (opts.ctrl) await page.keyboard.up('Control');
  await page.waitForTimeout(80);
  return b;
}
async function clickMenu(page, name) {
  await page.getByRole('menuitem', { name, exact: true }).click();
  await page.waitForTimeout(250);
}
async function bar(page, grid = '[aria-label="部品の在庫"]') {
  return page.evaluate((g) => document.querySelector(g)?.closest('.ssg-root')?.querySelector('.ssg-bottom-bar, [class*="bottom"]')?.textContent, grid);
}
async function visibleRowKeys(page, grid = '[aria-label="部品の在庫"]') {
  return page.evaluate((g) => {
    const root = document.querySelector(g);
    const host = root.closest('.ssg-root') || root;
    const hb = [...root.querySelectorAll('[role="columnheader"]')].reduce((m, h) => Math.max(m, h.getBoundingClientRect().bottom), 0);
    const bb = host.querySelector('.ssg-bottom-bar')?.getBoundingClientRect().top ?? host.getBoundingClientRect().bottom;
    const rows = [...root.querySelectorAll('[data-pane="center"][role="row"][data-row-key]')].filter((r) => { const b = r.getBoundingClientRect(); return b.top >= hb - 1 && b.bottom <= bb + 1; });
    return rows.map((r) => [Number(r.getAttribute('aria-rowindex')), r.getAttribute('data-row-key')]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  }, grid);
}
const logSince = async (page, n) => page.evaluate((n) => window.__mn1.log.slice(n), n);
const logLen = async (page) => page.evaluate(() => window.__mn1.log.length);
module.exports = { visibleRowKeys, bar, open, cellBox, BASE, menuItems, rightClick, click, clickMenu, logSince, logLen };
