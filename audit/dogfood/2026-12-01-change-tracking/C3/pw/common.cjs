const { domMarks } = require('./lib.cjs');
function mk(out) {
  const log = (...a) => { const s = a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' '); out.push(s); console.log(s); };
  const changes = (page) => page.evaluate(() => { const c = window.__grid.getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.map((r) => ({ k: r.rowKey, cols: r.columnKeys, vals: Object.fromEntries(r.columnKeys.map((k) => [k, r.row[k]])), orig: Object.fromEntries(r.columnKeys.map((k) => [k, r.original[k]])) })) }; });
  const cmp = async (page, label, extra = '') => {
    const m = await domMarks(page);
    const c = await changes(page);
    const vis = await page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-row[data-row-key]')].map((r) => r.getAttribute('data-row-key')))]);
    const visCells = await page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-row[data-row-key] .ssg-body-cell[data-ssg-col-key]')].map((c) => c.closest('[data-row-key]').getAttribute('data-row-key') + ':' + c.getAttribute('data-ssg-col-key')))]);
    const expectedCells = c.rows.flatMap((r) => r.cols.map((k) => `${r.k}:${k}`)).filter((x) => visCells.includes(x)).sort();
    const expectedHeaders = c.rows.map((r) => String(r.k)).filter((k) => vis.includes(k)).sort();
    const ok = JSON.stringify(expectedCells) === JSON.stringify(m.cells) && JSON.stringify(expectedHeaders) === JSON.stringify(m.headers) && m.marksWithoutTri === 0 && m.strayTri === 0;
    const chipExpected = c.rowCount === 0 ? null : 'match';
    log(`[${label}] ${ok ? 'OK' : 'MISMATCH'} chip=${m.chip} changes=${c.rowCount}r/${c.cellCount}c dom.cells=${JSON.stringify(m.cells)} dom.headers=${JSON.stringify(m.headers)}${ok ? '' : ' expected.cells=' + JSON.stringify(expectedCells) + ' expected.headers=' + JSON.stringify(expectedHeaders)} ${extra}`);
    return { m, c, ok };
  };
  const visibleTips = (page) => page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].filter((t) => getComputedStyle(t).visibility !== 'hidden' && getComputedStyle(t).opacity !== '0' && getComputedStyle(t).display !== 'none').map((t) => t.textContent));
  const menuItems = (page) => page.evaluate(() => [...document.querySelectorAll('.ssg-menu-panel [role="menuitem"], .ssg-menu-panel .ssg-menu-item, .ssg-menu-panel [role="separator"]')].map((i) => (i.getAttribute('role') === 'separator' ? '---' : i.textContent.trim() + (i.getAttribute('aria-disabled') === 'true' || i.disabled ? ' (disabled)' : ''))));
  return { log, changes, cmp, visibleTips, menuItems };
}
module.exports = { mk };
