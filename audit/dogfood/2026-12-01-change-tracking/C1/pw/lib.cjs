// 点検用の共通の部品
const { chromium } = require('playwright');
const path = require('path');
const SHOTS = path.join(__dirname, '..', 'shots');
const BASE = process.env.BASE || 'http://127.0.0.1:5621/';

async function open(opts = {}) {
  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1500, height: 900 },
    deviceScaleFactor: opts.dsf || 1,
    colorScheme: opts.colorScheme || 'light',
    locale: 'ja-JP',
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  page.on('dialog', (d) => { logs.push(`[dialog] ${d.type()} ${d.message()}`); d.dismiss().catch(() => {}); });
  await page.goto(BASE + (opts.query || ''));
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(300);
  return { browser, context, page, logs };
}

const shot = (page, name, opts = {}) => page.screenshot({ path: path.join(SHOTS, name + '.png'), ...opts });

// 描いている印と getChanges() を照らし合わせる
async function checkMarks(page, label = '') {
  const r = await page.evaluate(() => {
    const grid = window.__grid.current;
    const ch = grid.getChanges();
    const expect = new Map(ch.rows.map((r) => [String(r.rowKey), new Set(r.columnKeys)]));
    const problems = [];
    let cells = 0, marked = 0, headers = 0;
    const seen = new Set();
    document.querySelectorAll('.ssg-body-cell[data-ssg-col-key]').forEach((cell) => {
      const rowEl = cell.closest('[data-row-key]');
      if (!rowEl) return;
      const rk = rowEl.getAttribute('data-row-key');
      const ck = cell.getAttribute('data-ssg-col-key');
      const id = rk + '|' + ck;
      if (seen.has(id)) return; seen.add(id);
      cells++;
      const has = cell.classList.contains('ssg-body-cell--unsaved');
      const hasMark = !!cell.querySelector('.ssg-unsaved-mark');
      const exp = !!expect.get(rk)?.has(ck);
      if (has) marked++;
      if (has !== exp) problems.push(`cell ${id}: class=${has} expected=${exp}`);
      if (hasMark !== has) problems.push(`cell ${id}: mark el=${hasMark} class=${has}`);
    });
    document.querySelectorAll('.ssg-row-header-cell').forEach((h) => {
      const rowEl = h.closest('[data-row-key]');
      if (!rowEl) return;
      const rk = rowEl.getAttribute('data-row-key');
      headers++;
      const has = h.classList.contains('ssg-row-header-cell--unsaved');
      const exp = expect.has(rk);
      if (has !== exp) problems.push(`rowheader ${rk}: class=${has} expected=${exp}`);
    });
    document.querySelectorAll('.ssg-body-row[data-row-key]').forEach((row) => {
      const rk = row.getAttribute('data-row-key');
      const has = row.classList.contains('ssg-body-row--unsaved');
      const exp = expect.has(rk);
      if (has !== exp) problems.push(`row ${rk}: class=${has} expected=${exp}`);
    });
    const chip = document.querySelector('.ssg-bar-chip--unsaved');
    return { rowCount: ch.rowCount, cellCount: ch.cellCount, cells, marked, headers, problems: [...new Set(problems)].slice(0, 20), chip: chip ? chip.textContent : null };
  });
  console.log(`[marks${label ? ' ' + label : ''}] rows=${r.rowCount} cells=${r.cellCount} rendered=${r.cells} marked=${r.marked} chip=${JSON.stringify(r.chip)} problems=${r.problems.length}`);
  for (const p of r.problems) console.log('   !', p);
  return r;
}

async function changes(page) {
  return page.evaluate(() => {
    const ch = window.__grid.current.getChanges();
    return { rowCount: ch.rowCount, cellCount: ch.cellCount, rows: ch.rows.map((r) => ({ k: r.rowKey, cols: r.columnKeys, row: r.row, original: r.original })) };
  });
}

// ビューの行・列のセルの中心を押す
async function cellBox(page, rowKey, colKey) {
  const loc = page.locator(`[data-row-key="${rowKey}"] .ssg-body-cell[data-ssg-col-key="${colKey}"]`).first();
  return loc.boundingBox();
}
async function clickCell(page, rowKey, colKey, opts = {}) {
  const b = await cellBox(page, rowKey, colKey);
  if (!b) throw new Error(`cell not found ${rowKey} ${colKey}`);
  if (opts.shift) await page.keyboard.down('Shift');
  if (opts.button === 'right') await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' });
  else await page.mouse.click(b.x + (opts.dx ?? b.width / 2), b.y + (opts.dy ?? b.height / 2));
  if (opts.shift) await page.keyboard.up('Shift');
  return b;
}
async function dblCell(page, rowKey, colKey) {
  const b = await cellBox(page, rowKey, colKey);
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
}
// セルを選んで打ち込んで Enter
async function typeInto(page, rowKey, colKey, text, key = 'Enter') {
  await clickCell(page, rowKey, colKey);
  await page.keyboard.type(text);
  await page.waitForTimeout(50);
  if (key) await page.keyboard.press(key);
  await page.waitForTimeout(80);
}
// 日本語は印字キーで打ち始められない(Playwright の type は IME を通さない)ので、F2 で開いて全部選んでから打つ
async function typeJa(page, rowKey, colKey, text, key = 'Enter') {
  await clickCell(page, rowKey, colKey);
  await page.keyboard.press('F2');
  await page.waitForTimeout(60);
  await page.keyboard.press('Control+a');
  await page.keyboard.type(text);
  await page.waitForTimeout(50);
  if (key) await page.keyboard.press(key);
  await page.waitForTimeout(80);
}
// セルの端を押す(チェックボックスを押さずに選ぶ)
async function clickCellEdge(page, rowKey, colKey) {
  const b = await cellBox(page, rowKey, colKey);
  await page.mouse.click(b.x + 4, b.y + b.height / 2);
  return b;
}
async function cellText(page, rowKey, colKey) {
  return page.locator(`[data-row-key="${rowKey}"] .ssg-body-cell[data-ssg-col-key="${colKey}"]`).first().innerText();
}
async function setMode(page, mode, delay) {
  await page.evaluate(([m, d]) => { window.__server.setServerMode(m); window.__server.setFixedDelay(d ?? null); }, [mode, delay]);
}

// 画面に見えている行のキー(上から)
async function visibleRowKeys(page) {
  return page.evaluate(() => {
    const sc = document.querySelector('.ssg-root [role=grid]') || document.querySelector('.ssg-root');
    const header = document.querySelector('.ssg-root .ssg-header-cell').getBoundingClientRect();
    const roots = document.querySelector('.ssg-root').getBoundingClientRect();
    const bottomBar = document.querySelector('.ssg-root .ssg-bar--bottom');
    const bottom = bottomBar ? bottomBar.getBoundingClientRect().top : roots.bottom;
    const out = [];
    document.querySelectorAll('.ssg-body-row[data-pane=left][data-row-key]').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top >= header.bottom - 1 && r.bottom <= bottom + 1) out.push([r.top, el.getAttribute('data-row-key')]);
    });
    return out.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  });
}
module.exports = { visibleRowKeys, typeJa, clickCellEdge, open, shot, checkMarks, changes, clickCell, dblCell, typeInto, cellText, cellBox, setMode, SHOTS, BASE };
