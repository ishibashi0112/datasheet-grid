const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.resolve(__dirname, '../../shots');
const BASE = process.env.BASE || 'http://localhost:5664';

async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1300, height: 900 },
    deviceScaleFactor: opts.dsf || 1,
    forcedColors: opts.forcedColors,
    colorScheme: opts.colorScheme,
    locale: 'ja-JP',
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(BASE + (opts.query || '/'));
  await page.waitForSelector('.ssg-body-cell');
  return { browser, context, page, logs };
}

async function shot(page, name, opts = {}) {
  const p = path.join(SHOTS, name + '.png');
  await page.screenshot({ path: p, ...opts });
  return p;
}

async function activeInfo(page) {
  return page.evaluate(() => {
    const a = document.activeElement;
    if (!a) return null;
    return {
      tag: a.tagName,
      cls: a.className && String(a.className).slice(0, 80),
      label: a.getAttribute('aria-label'),
      text: (a.textContent || '').trim().slice(0, 40),
      role: a.getAttribute('role'),
      type: a.getAttribute('type'),
      inDialog: !!a.closest('dialog'),
      inFindBar: !!a.closest('.ssg-find-bar'),
    };
  });
}

async function clickCell(page, rowIndexAria, colKeyOrIndex, scope = 'main') {
  // aria-rowindex と列のテキストで探す
}

module.exports = { open, shot, activeInfo, SHOTS, BASE };
