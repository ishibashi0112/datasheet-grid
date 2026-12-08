const { chromium } = require('playwright');
const BASE = 'http://localhost:5785/';

async function setup(query = '', opts = {}) {
  const browser = await chromium.launch(opts.launch || {});
  const context = await browser.newContext({
    viewport: opts.viewport || { width: 1400, height: 800 },
    deviceScaleFactor: opts.dsf || 1,
    ...(opts.context || {}),
  });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE.replace(/\/$/, '') });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => {
    if (m.text().startsWith('[vite]')) return;
    logs.push(`[${m.type()}] ${m.text()}`);
  });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}\n${e.stack || ''}`));
  await page.goto(BASE + query);
  await page.waitForFunction(() => window.__mn5 && window.__mn5.log.some((e) => e.kind === 'loaded'), null, { timeout: 30000 });
  await page.waitForTimeout(400);
  return { browser, context, page, logs };
}

const cellSel = (rowKey, colKey) => `[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`;
async function cellBox(page, rowKey, colKey, { check = true } = {}) {
  const loc = page.locator(cellSel(rowKey, colKey)).first();
  const box = await loc.boundingBox();
  if (!box) throw new Error(`no cell ${rowKey}/${colKey}`);
  if (check) {
    const ok = await page.evaluate(([sel, x, y]) => {
      const el = document.elementFromPoint(x, y);
      const cell = document.querySelector(sel);
      return !!(el && cell && cell.contains(el));
    }, [cellSel(rowKey, colKey), box.x + box.width / 2, box.y + box.height / 2]);
    if (!ok) throw new Error(`cell ${rowKey}/${colKey} is not hit-testable at its center (hidden or covered)`);
  }
  return box;
}
async function clickCell(page, rowKey, colKey, opts = {}) {
  const b = await cellBox(page, rowKey, colKey);
  const mods = opts.modifiers || [];
  for (const m of mods) await page.keyboard.down(m);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: opts.button, clickCount: opts.clickCount });
  for (const m of mods) await page.keyboard.up(m);
}
async function dragCells(page, from, to) {
  const a = await cellBox(page, from[0], from[1]);
  const b = await cellBox(page, to[0], to[1]);
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2 + b.width / 2, (a.y + b.y) / 2 + b.height / 2, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 });
  await page.mouse.up();
}
async function rightClickCell(page, rowKey, colKey) {
  const b = await cellBox(page, rowKey, colKey);
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' });
  await page.waitForTimeout(250);
}
async function rightClickRowHeader(page, rowKey) {
  const loc = page.locator(`[data-row-key="${rowKey}"] [role="rowheader"]`).first();
  const b = await loc.boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' });
  await page.waitForTimeout(250);
}
async function menuItems(page) {
  return page.evaluate(() => {
    const panel = document.querySelector('.ssg-menu-panel[role="menu"]');
    if (!panel) return null;
    return [...panel.children].map((el) => {
      if (el.getAttribute('role') === 'separator') return '---';
      const label = el.querySelector('.ssg-menu-label')?.textContent ?? el.textContent;
      const sc = el.querySelector('.ssg-menu-shortcut')?.textContent;
      const dis = el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true';
      const danger = el.classList.contains('ssg-menu-item--danger');
      return `${label}${sc ? ' [' + sc + ']' : ''}${dis ? ' (disabled)' : ''}${danger ? ' (danger)' : ''}`;
    });
  });
}
async function chooseMenu(page, label) {
  const item = page.locator('.ssg-menu-panel[role="menu"] [role="menuitem"]', { hasText: label }).first();
  const b = await item.boundingBox();
  if (!b) throw new Error('no menu item ' + label);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 3 });
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.waitForTimeout(300);
}
const ev = (page, fn, arg) => page.evaluate(fn, arg);
async function rowsInfo(page, ids = []) {
  return page.evaluate((ids) => {
    const rows = window.__mn5.getRows();
    const out = { length: rows.length, head: rows.slice(0, 12).map((r) => r.id) };
    out.pick = {};
    for (const id of ids) {
      const i = rows.findIndex((r) => r.id === id);
      out.pick[id] = i < 0 ? null : { index: i, row: JSON.parse(JSON.stringify(rows[i])) };
    }
    return out;
  }, ids);
}
async function idsAround(page, index, before = 2, after = 6) {
  return page.evaluate(([i, b, a]) => window.__mn5.getRows().slice(Math.max(0, i - b), i + a).map((r) => r.id), [index, before, after]);
}
async function notes(page) {
  return page.evaluate(() => JSON.parse(JSON.stringify(window.__mn5.getNotes())));
}
async function logOf(page, kind, since = 0) {
  return page.evaluate(([k, s]) => window.__mn5.log.slice(s).filter((e) => !k || e.kind === k), [kind, since]);
}
async function logLen(page) {
  return page.evaluate(() => window.__mn5.log.length);
}
async function state(page) {
  return page.evaluate(() => JSON.parse(JSON.stringify(window.__mn5.grid.getState())));
}
async function readClipboard(page) {
  return page.evaluate(() => navigator.clipboard.readText());
}
async function writeClipboard(page, text) {
  return page.evaluate((t) => navigator.clipboard.writeText(t), text);
}
async function noteDialog(page) {
  return page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    if (!d) return null;
    const r = d.getBoundingClientRect();
    const ta = d.querySelector('textarea');
    return {
      label: d.getAttribute('aria-label') || d.getAttribute('aria-labelledby'),
      text: d.innerText.slice(0, 300),
      rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      value: ta ? ta.value : null,
      readOnly: ta ? ta.readOnly : null,
      focusInTextarea: document.activeElement === ta,
      active: document.activeElement ? document.activeElement.tagName + '.' + document.activeElement.className : null,
    };
  });
}
async function activeInfo(page) {
  return page.evaluate(() => {
    const a = document.activeElement;
    return a ? { tag: a.tagName, cls: String(a.className).slice(0, 80), role: a.getAttribute('role'), text: (a.textContent || '').slice(0, 40) } : null;
  });
}
async function imeType(page, composing, final) {
  const cdp = await page.context().newCDPSession(page);
  for (let i = 1; i <= composing.length; i++) {
    await cdp.send('Input.imeSetComposition', { text: composing.slice(0, i), selectionStart: i, selectionEnd: i });
    await page.waitForTimeout(30);
  }
  await cdp.send('Input.insertText', { text: final });
  await page.waitForTimeout(50);
  await cdp.detach();
}
module.exports = { setup, cellSel, cellBox, clickCell, dragCells, rightClickCell, rightClickRowHeader, menuItems, chooseMenu, ev, rowsInfo, idsAround, notes, logOf, logLen, state, readClipboard, writeClipboard, noteDialog, activeInfo, imeType };

// 描かれているセルの印(has-note)と、メモの配列 + 列の cellNote(件数 0)から期待する印を比べる
async function checkMarks(page) {
  return page.evaluate(() => {
    const notes = window.__mn5.getNotes();
    const rows = window.__mn5.getRows();
    const byId = new Map(rows.map((r) => [r.id, r]));
    const expected = new Set(notes.map((n) => `${n.rowKey}|${n.columnKey}`));
    const bad = [];
    let checked = 0;
    for (const cell of document.querySelectorAll('[data-row-key] [data-ssg-col-key]')) {
      const rowKey = cell.closest('[data-row-key]').getAttribute('data-row-key');
      const colKey = cell.getAttribute('data-ssg-col-key');
      const row = byId.get(rowKey);
      if (!row) continue;
      checked++;
      const want = expected.has(`${rowKey}|${colKey}`) || (colKey === 'count' && row.count === 0);
      const has = cell.classList.contains('ssg-body-cell--has-note');
      if (want !== has) bad.push({ rowKey, colKey, want, has, text: cell.textContent.slice(0, 20) });
    }
    return { checked, bad };
  });
}
module.exports.checkMarks = checkMarks;
