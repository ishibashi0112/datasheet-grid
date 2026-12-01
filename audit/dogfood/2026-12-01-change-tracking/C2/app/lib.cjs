// 試験の共通の部品
const { chromium } = require('playwright');
const SHOTS = __dirname + '/../shots/';
async function open(url, opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 }, deviceScaleFactor: opts.dpr ?? 1, colorScheme: opts.colorScheme ?? 'light' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(url).origin });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => { const t = m.text(); if (!t.startsWith('[C2]') && !t.includes('[vite]') && !t.includes('React DevTools')) logs.push(`${m.type()}: ${t}`); });
  page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(500);
  return { browser, context, page, logs };
}
// 見えている印と getChanges() を照らし合わせる
async function checkMarks(page, label = '') {
  return page.evaluate((label) => {
    const grid = window.__c2.grid();
    const ch = grid.getChanges();
    const expected = new Map(ch.rows.map((r) => [String(r.rowKey), new Set(r.columnKeys)]));
    const problems = [];
    const seenRows = new Set();
    // 中央と左右のペインで同じ行が複数回描かれる
    for (const cell of document.querySelectorAll('.ssg-body-row[data-row-key] .ssg-body-cell[data-ssg-col-key]')) {
      const row = cell.closest('.ssg-body-row');
      if (row.closest('.ssg-pinned-rows')) continue;
      const key = row.getAttribute('data-row-key');
      const col = cell.getAttribute('data-ssg-col-key');
      const marked = cell.classList.contains('ssg-body-cell--unsaved');
      const want = expected.get(key)?.has(col) ?? false;
      seenRows.add(key);
      if (marked !== want) problems.push(`cell ${key}/${col} marked=${marked} want=${want}`);
      if (marked && !cell.querySelector('.ssg-unsaved-mark')) problems.push(`cell ${key}/${col} no .ssg-unsaved-mark`);
    }
    for (const rh of document.querySelectorAll('.ssg-row-header-cell')) {
      const row = rh.closest('[data-row-key]');
      if (!row) continue;
      const key = row.getAttribute('data-row-key');
      const marked = rh.classList.contains('ssg-row-header-cell--unsaved');
      const want = expected.has(key);
      if (marked !== want) problems.push(`rowheader ${key} marked=${marked} want=${want}`);
    }
    for (const row of document.querySelectorAll('.ssg-body-row[data-row-key]')) {
      const key = row.getAttribute('data-row-key');
      if (row.closest('.ssg-pinned-rows')) continue;
      const marked = row.classList.contains('ssg-body-row--unsaved');
      if (row.classList.contains('ssg-group-row')) continue;
      const want = expected.has(key);
      if (marked !== want) problems.push(`row ${key} marked=${marked} want=${want}`);
    }
    const chip = document.querySelector('.ssg-bar-chip--unsaved');
    const chipText = chip ? chip.textContent : null;
    const wantChip = ch.rowCount === 0 ? null : `未保存 ${ch.rowCount} 行・${ch.cellCount} セル`;
    if ((chipText ?? null) !== wantChip) problems.push(`chip "${chipText}" want "${wantChip}"`);
    return { label, rowCount: ch.rowCount, cellCount: ch.cellCount, visibleRows: seenRows.size, problems: problems.slice(0, 20), problemCount: problems.length };
  }, label);
}
async function cell(page, rowKey, col) {
  const loc = page.locator(`.ssg-body-row[data-row-key="${rowKey}"] .ssg-body-cell[data-ssg-col-key="${col}"]`).first();
  return loc;
}
module.exports = { open, checkMarks, cell, SHOTS };
