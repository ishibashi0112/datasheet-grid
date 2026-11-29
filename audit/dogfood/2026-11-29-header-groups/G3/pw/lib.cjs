const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.join(__dirname, 'shots');
async function open(opts = {}) {
  const url = opts.url || process.env.URL || 'http://127.0.0.1:5603/';
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: opts.viewport || { width: 1400, height: 800 }, deviceScaleFactor: 1 });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  if (opts.init) await page.addInitScript(opts.init);
  await page.goto(url);
  await page.waitForSelector('.ssg-root');
  await waitLoaded(page);
  return { browser, context, page, logs };
}
async function waitLoaded(page, timeout = 5000) {
  // スケルトン行が無くなるまで待つ
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const n = await page.evaluate(() => document.querySelectorAll('[aria-busy="true"][role="row"], .ssg-row--skeleton, [data-ssg-skeleton]').length);
    const rows = await page.evaluate(() => document.querySelectorAll('[role="row"][aria-rowindex]').length);
    if (n === 0 && rows > 3) return;
    await page.waitForTimeout(100);
  }
}
async function shot(page, name, clip) {
  const p = path.join(SHOTS, name + '.png');
  await page.screenshot({ path: p, clip });
  return p;
}
async function headerInfo(page) {
  return page.evaluate(() => {
    const out = [];
    document.querySelectorAll('.ssg-col-group-cell').forEach((el) => {
      const r = el.getBoundingClientRect();
      out.push({ key: el.getAttribute('data-ssg-col-group'), text: el.textContent.trim(), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), pane: el.closest('[data-pane]')?.getAttribute('data-pane'), colindex: el.getAttribute('aria-colindex'), colspan: el.getAttribute('aria-colspan'), cls: el.className });
    });
    return out;
  });
}
async function colHeaders(page) {
  return page.evaluate(() => {
    const out = [];
    document.querySelectorAll('[role="columnheader"]:not(.ssg-col-group-cell)').forEach((el) => {
      const r = el.getBoundingClientRect();
      out.push({ key: el.getAttribute('data-ssg-col-key'), pane: el.closest('[data-pane]')?.getAttribute('data-pane'), text: el.textContent.trim(), x: Math.round(r.x), w: Math.round(r.width), y: Math.round(r.y), h: Math.round(r.height), colindex: el.getAttribute('aria-colindex') });
    });
    return out;
  });
}
async function order(page) {
  return page.evaluate(() => window.__grid.getState().columns.map((c) => c.key + (c.pinned ? '@' + c.pinned : '') + (c.visible === false ? '(hidden)' : '')).join(' '));
}
async function headerBox(page, key) {
  return page.evaluate((key) => {
    const el = document.querySelector(`[role="columnheader"][data-ssg-col-key="${key}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  }, key);
}
async function groupBox(page, key, nth = 0) {
  return page.evaluate(([key, nth]) => {
    const el = document.querySelectorAll(`.ssg-col-group-cell[data-ssg-col-group="${key}"]`)[nth];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  }, [key, nth]);
}
async function dragFrom(page, from, to, opts = {}) {
  const steps = opts.steps || 12;
  await page.mouse.move(from.x, from.y);
  await page.waitForTimeout(150);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
    await page.waitForTimeout(30);
  }
  await page.waitForTimeout(200);
  if (opts.beforeUp) await opts.beforeUp();
  if (opts.cancel) { await page.keyboard.press('Escape'); await page.waitForTimeout(100); }
  await page.mouse.up();
  await page.waitForTimeout(500);
}
async function gripOf(page, key) {
  const b = await headerBox(page, key);
  await page.mouse.move(b.x + b.w / 2, b.y + b.h - 10);
  await page.waitForTimeout(200);
  return page.evaluate((key) => {
    const g = document.querySelector(`[role="columnheader"][data-ssg-col-key="${key}"] .ssg-header-grip`);
    if (!g) return null;
    const r = g.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, key);
}
async function groupGripOf(page, key, nth = 0) {
  const b = await groupBox(page, key, nth);
  await page.mouse.move(b.x + 20, b.y + b.h / 2);
  await page.waitForTimeout(200);
  return page.evaluate(([key, nth]) => {
    const g = document.querySelectorAll(`.ssg-col-group-cell[data-ssg-col-group="${key}"]`)[nth]?.querySelector('.ssg-col-group-grip');
    if (!g) return null;
    const r = g.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2, visible: getComputedStyle(g).opacity };
  }, [key, nth]);
}
async function indicator(page) {
  return page.evaluate(() => {
    const els = [...document.querySelectorAll('.ssg-col-drop-indicator')].filter((el) => getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0);
    return els.map((el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), h: Math.round(r.height), pane: el.closest('[data-pane]')?.getAttribute('data-pane') }; });
  });
}
module.exports = { order, headerBox, groupBox, dragFrom, gripOf, groupGripOf, indicator, open, shot, waitLoaded, headerInfo, colHeaders, SHOTS };
async function openColumnMenu(page, key) {
  const b = await headerBox(page, key);
  await page.mouse.move(b.x + b.w / 2, b.y + b.h - 10);
  await page.waitForTimeout(200);
  await page.click(`[role="columnheader"][data-ssg-col-key="${key}"] button[aria-haspopup="menu"]`);
  await page.waitForTimeout(300);
}
async function pinVia(page, key, label) {
  await openColumnMenu(page, key);
  await page.hover('[role="menu"] [role^="menuitem"]:has-text("列の固定")');
  await page.waitForTimeout(300);
  await page.click(`[role="menu"] [role^="menuitem"]:has-text("${label}")`);
  await page.waitForTimeout(600);
}
module.exports.openColumnMenu = openColumnMenu;
module.exports.pinVia = pinVia;
async function openToolPanelColumns(page, key = 'company') {
  await openColumnMenu(page, key);
  await page.click('[role="menu"] [role^="menuitem"]:has-text("列の表示")');
  await page.waitForTimeout(800);
}
module.exports.openToolPanelColumns = openToolPanelColumns;
