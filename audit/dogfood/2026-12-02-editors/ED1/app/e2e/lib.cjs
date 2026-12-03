const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.join(__dirname, '..', '..', 'shots');
const BASE = process.env.BASE || 'http://127.0.0.1:5651/';

async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1400, height: 860 },
    deviceScaleFactor: opts.dsf || 1,
    locale: 'ja-JP',
    timezoneId: 'Asia/Tokyo',
    colorScheme: opts.colorScheme || 'light',
    ...(opts.context || {}),
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[console.${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack}`));
  await page.goto(BASE + (opts.query || ''));
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(500);
  return { browser, context, page, logs };
}

async function shot(page, name, opts = {}) {
  const p = path.join(SHOTS, name + '.png');
  await page.screenshot({ path: p, ...opts });
  return p;
}

// セルの要素(行キー・列キー)
function cellSel(rowKey, colKey) {
  return `[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`;
}

module.exports = { open, shot, cellSel, BASE };

async function rowVal(page, rowKey, key) {
  return page.evaluate(([k, c]) => {
    const r = window.__app.rows().find((x) => x.id === k);
    return r ? r[c] : '__no_row__';
  }, [rowKey, key]);
}
async function editorState(page) {
  return page.evaluate(() => {
    const ed = document.querySelector('.ssg-cell-editor');
    const input = ed && ed.querySelector('input,textarea');
    const msgs = [...document.querySelectorAll('[role="alert"], .ssg-editor-error, .ssg-cell-editor-error, [class*="error"]')]
      .filter((e) => e.offsetParent !== null && e.textContent.trim())
      .map((e) => `${e.className}: ${e.textContent.trim()}`);
    return { open: !!ed, value: input ? input.value : null, msgs };
  });
}
async function ensureVisible(page, rowKey, colKey) {
  const loc = page.locator(cellSel(rowKey, colKey)).first();
  if ((await loc.count()) === 0 || !(await loc.isVisible())) {
    await page.evaluate(([k, c]) => {
      const g = window.__app.grid();
      const r = g.getViewRowIndex(k);
      const ci = g.getColIndex(c);
      g.scrollToCell(r, ci, { align: 'center' });
    }, [rowKey, colKey]);
    await page.waitForTimeout(250);
  }
  return loc;
}
async function clickCell(page, rowKey, colKey, opts) {
  const loc = await ensureVisible(page, rowKey, colKey);
  await loc.click(opts);
}
module.exports.ensureVisible = ensureVisible;
module.exports.rowVal = rowVal;
module.exports.editorState = editorState;
module.exports.clickCell = clickCell;
