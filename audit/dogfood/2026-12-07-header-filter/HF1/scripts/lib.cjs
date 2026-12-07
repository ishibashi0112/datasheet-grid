const { chromium } = require('playwright');

const BASE = process.env.BASE || 'http://127.0.0.1:5771/';

async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1440, height: 900 },
    deviceScaleFactor: opts.dpr || 1,
    ...(opts.context || {}),
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE.replace(/\/$/, '') });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  if (opts.init) await page.addInitScript(opts.init);
  await page.goto(BASE + (opts.query || ''));
  await page.waitForFunction(() => window.__grid && window.__grid.getRowCounts && window.__grid.getRowCounts().total > 0, null, { timeout: 15000 });
  await page.waitForTimeout(300);
  return { browser, context, page, logs };
}

const counts = (page) => page.evaluate(() => window.__grid.getRowCounts());
const filters = (page) => page.evaluate(() => window.__grid.getState().filters);
const lastLog = (page) => page.evaluate(() => (window.__filterLog || []).slice(-1)[0]);
const logLen = (page) => page.evaluate(() => (window.__filterLog || []).length);

// 列のキーの欄の入力欄
const input = (page, key) => page.locator(`.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"] input.ssg-header-filter-input`);
const cell = (page, key) => page.locator(`.ssg-header-filter-cell[data-ssg-header-filter-key="${key}"]`);

// 期待の行の数を rows から計算する
async function expectCount(page, fnSrc) {
  return page.evaluate((src) => {
    const fn = new Function('r', 'return (' + src + ')(r)');
    return window.__rows.filter((r) => fn(r)).length;
  }, fnSrc);
}

async function activeInfo(page) {
  return page.evaluate(() => {
    const a = document.activeElement;
    if (!a) return null;
    const hf = a.closest('.ssg-header-filter-cell');
    return {
      tag: a.tagName,
      cls: a.className && String(a.className).slice(0, 80),
      aria: a.getAttribute('aria-label'),
      hfKey: hf ? hf.getAttribute('data-ssg-header-filter-key') : null,
      value: 'value' in a ? a.value : undefined,
      testid: a.closest('[data-testid]') ? a.closest('[data-testid]').getAttribute('data-testid') : null,
      activeCell: window.__grid ? window.__grid.getActiveCell && window.__grid.getActiveCell() : null,
    };
  });
}

module.exports = { open, counts, filters, lastLog, logLen, input, cell, expectCount, activeInfo, BASE };

// 打ち終わりの待ち(300ms)+ 行の描き直し(useDeferredValue)を待ち、行の数が 2 回続けて同じになるまで待つ
async function settle(page, min = 700) {
  await page.waitForTimeout(min);
  let prev = null;
  for (let i = 0; i < 40; i++) {
    const s = await page.evaluate(() => JSON.stringify([window.__grid.getRowCounts().shown, JSON.stringify(window.__grid.getState().filters)]));
    if (s === prev) return;
    prev = s;
    await page.waitForTimeout(100);
  }
}
module.exports.settle = settle;
