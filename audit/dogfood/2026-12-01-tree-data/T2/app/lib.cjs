const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.join(__dirname, '..', 'shots');
const BASE = process.env.BASE || 'http://localhost:5632/';

async function open(query = '?arrive=0', { viewport = { width: 1400, height: 900 }, dsf = 1, launchArgs = [], permissions } = {}) {
  const browser = await chromium.launch({ args: launchArgs });
  const context = await browser.newContext({ viewport, deviceScaleFactor: dsf });
  if (permissions) await context.grantPermissions(permissions);
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => {
    const t = m.text();
    if (t.includes('[vite]') || t.includes('React DevTools')) return;
    logs.push(`[${m.type()}] ${t}`);
  });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.addInitScript({ path: path.join(__dirname, 'verify-page.js') });
  await page.goto(BASE + query);
  await page.waitForSelector('.ssg-body-row[data-pane="center"]', { timeout: 120000 });
  await page.waitForTimeout(300);
  return { browser, context, page, logs };
}

async function settle(page, ms = 150) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 0)))));
  if (ms) await page.waitForTimeout(ms);
}

async function verify(page, opts = {}, label = '') {
  const res = await page.evaluate((o) => window.__verify(o), opts);
  const ok = res.mismatches.length === 0;
  console.log(`[verify ${label}] ${ok ? 'OK' : 'NG'} visible=${res.visibleCount} rowcount=${res.ariaRowcount} checked=${res.checked} idx=${res.firstIdx}-${res.lastIdx} (${res.ms}ms)`);
  if (!ok) console.log(JSON.stringify(res.mismatches.slice(0, 10), null, 1));
  return res;
}

async function shot(page, name) {
  const p = path.join(SHOTS, name + '.png');
  await page.screenshot({ path: p });
  return p;
}

async function rowBox(page, key, colKey = 'name') {
  return page.evaluate(
    ([k, c]) => {
      const el = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"] [data-ssg-col-key="${c}"]`);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height };
    },
    [key, colKey],
  );
}

async function toggleBox(page, key) {
  return page.evaluate((k) => {
    const el = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"] .ssg-tree-toggle`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  }, key);
}

async function clickCell(page, key, colKey = 'name', dx = 0.6) {
  const b = await rowBox(page, key, colKey);
  if (!b) throw new Error('cell not rendered ' + key + ' ' + colKey);
  await page.mouse.click(b.x + b.w * dx, b.y + b.h / 2);
}

async function activeInfo(page) {
  return page.evaluate(() => {
    const g = window.__t2.grid();
    const ac = g.getActiveCell();
    const sel = g.getSelection();
    let key = null;
    if (ac) {
      const el = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${ac.row}"]`);
      key = el ? el.dataset.rowKey : '(not rendered)';
    }
    return { ac, key, sel };
  });
}

module.exports = { open, settle, verify, shot, rowBox, toggleBox, clickCell, activeInfo, SHOTS };
