const { changes } = require('./lib.cjs');
// 行を見える所へ出してからセルを返す
async function cell(page, key, col) {
  await page.evaluate((key) => { const g = window.__e5.grid(); const i = g.getViewRowIndex(key); if (i >= 0) g.scrollToRow(i, { align: 'center' }); }, key);
  await page.waitForTimeout(120);
  return page.locator(`.ssg-body-row[data-row-key="${key}"] [data-ssg-col-key="${col}"]`);
}
// 自分の控えと getChanges を比べる
function createModel() {
  const m = { added: new Set(), removed: new Set(), cells: new Map() };
  m.edit = (key, col) => { if (m.added.has(key)) return; if (!m.cells.has(key)) m.cells.set(key, new Set()); m.cells.get(key).add(col); };
  m.unedit = (key, col) => { const s = m.cells.get(key); if (!s) return; s.delete(col); if (!s.size) m.cells.delete(key); };
  return m;
}
async function compare(page, m, label) {
  const c = await changes(page);
  const errs = [];
  const gotAdded = new Set(c.added.map((a) => String(a.key)));
  const gotRemoved = new Set(c.removed.map((a) => String(a.key)));
  for (const k of m.added) if (!gotAdded.has(k)) errs.push(`added missing ${k}`);
  for (const k of gotAdded) if (!m.added.has(k)) errs.push(`added extra ${k}`);
  for (const k of m.removed) if (!gotRemoved.has(k)) errs.push(`removed missing ${k}`);
  for (const k of gotRemoved) if (!m.removed.has(k)) errs.push(`removed extra ${k}`);
  const gotCells = new Map(c.rows.map((r) => [String(r.key), new Set(r.cols)]));
  for (const [k, cols] of m.cells) { const g = gotCells.get(k); if (!g) { errs.push(`row missing ${k} [${[...cols]}]`); continue; } for (const col of cols) if (!g.has(col)) errs.push(`cell missing ${k}.${col}`); for (const col of g) if (!cols.has(col)) errs.push(`cell extra ${k}.${col}`); }
  for (const [k, g] of gotCells) if (!m.cells.has(k)) errs.push(`row extra ${k} [${[...g]}]`);
  if (c.addedCount !== m.added.size) errs.push(`addedCount ${c.addedCount} != ${m.added.size}`);
  if (c.removedCount !== m.removed.size) errs.push(`removedCount ${c.removedCount} != ${m.removed.size}`);
  console.log(`[${errs.length ? 'NG' : 'OK'}] ${label}: added ${c.addedCount} removed ${c.removedCount} rows ${c.rowCount} cells ${c.cellCount}${errs.length ? ' :: ' + errs.join('; ') : ''}`);
  return { c, errs };
}
async function addLine(page, code, name, qty) {
  await page.click('#btn-add');
  await page.keyboard.type(code);
  await page.keyboard.press('Tab');
  if (name) { await page.keyboard.press('Enter'); await page.keyboard.insertText(name); }
  await page.keyboard.press('Tab');
  if (qty != null) await page.keyboard.type(String(qty));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  return page.evaluate((code) => window.__e5.rows().find((r) => r.code === code)?.id, code);
}
module.exports = { cell, createModel, compare, addLine };
