const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:3623';

async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1400, height: 900 },
    deviceScaleFactor: opts.dsf || 1,
    colorScheme: opts.colorScheme || 'light',
    ...(opts.context || {}),
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push({ type: m.type(), text: m.text() }));
  page.on('pageerror', (e) => logs.push({ type: 'pageerror', text: String(e && e.stack || e) }));
  page.on('dialog', async (d) => { logs.push({ type: 'dialog', text: d.type() + ': ' + d.message() }); await d.accept(); });
  return { browser, context, page, logs };
}

async function resetServer() {
  const r = await fetch(BASE + '/api/reset', { method: 'POST' });
  if (!r.ok) throw new Error('reset failed ' + r.status);
}
async function gotoRoster(page, path = '/employees', { reset = true } = {}) {
  if (reset) await resetServer();
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell[data-ssg-col-key="nameEn"]', { timeout: 60000 });
  await page.waitForTimeout(300);
}

// DOM の印(セル・行番号・バー)
async function domMarks(page) {
  return page.evaluate(() => {
    const cells = [...document.querySelectorAll('.ssg-body-cell--unsaved')].map((c) => {
      const row = c.closest('[data-row-key]');
      return `${row ? row.getAttribute('data-row-key') : '?'}:${c.getAttribute('data-ssg-col-key')}`;
    });
    const marksWithoutTri = [...document.querySelectorAll('.ssg-body-cell--unsaved')].filter((c) => !c.querySelector('.ssg-unsaved-mark')).length;
    const strayTri = [...document.querySelectorAll('.ssg-unsaved-mark')].filter((m) => !m.closest('.ssg-body-cell--unsaved')).length;
    const headers = [...document.querySelectorAll('.ssg-row-header-cell--unsaved')].map((c) => {
      const row = c.closest('[data-row-key]');
      return row ? row.getAttribute('data-row-key') : c.getAttribute('data-row-key') || '?';
    });
    const rowsUnsaved = [...new Set([...document.querySelectorAll('.ssg-body-row--unsaved')].map((r) => r.getAttribute('data-row-key')))];
    const chip = document.querySelector('.ssg-bar-chip--unsaved');
    return {
      cells: [...new Set(cells)].sort(),
      headers: [...new Set(headers)].sort(),
      rowsUnsaved: rowsUnsaved.sort(),
      chip: chip ? chip.textContent : null,
      marksWithoutTri,
      strayTri,
    };
  });
}

// 見えている行のキーの一覧
async function visibleRowKeys(page) {
  return page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-row[data-row-key]')].map((r) => r.getAttribute('data-row-key')))]);
}

async function cell(page, rowKey, colKey) {
  return page.locator(`.ssg-body-row[data-row-key="${rowKey}"] .ssg-body-cell[data-ssg-col-key="${colKey}"]`).first();
}

module.exports = { open, gotoRoster, resetServer, domMarks, visibleRowKeys, cell, BASE };
