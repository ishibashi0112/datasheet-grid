// Draft in the new row + select an old row's checkbox + click "Delete selected" (applyRows) quickly.
const { open, reset, state, selectRowCheckbox } = require('./lib');
const sum = (s) => ({ rowsLen: s.rowsLen, newRow: s.newRow, added: s.changes.added.map((a) => a.row.description), removed: s.changes.removed.map((r) => r.rowKey) });
(async () => {
  for (const [how, hold] of [['mouse-quick', 0], ['mouse-100ms', 100], ['touch', 0]]) {
    await reset('never');
    const { browser, page, logs } = await open({ mobile: how === 'touch' });
    const k = page.keyboard;
    await page.evaluate(() => window.__grid.focusNewRow());
    await k.press('ArrowRight'); await k.press('ArrowRight');
    await k.type('Draft X'); await k.press('Tab'); // draft exists, editor closed
    await page.evaluate(() => { const g = window.__grid; g.setRowSelection ? g.setRowSelection({ type: 'include', rowKeys: ['exp-00995'] }) : null; });
    let sel = await page.evaluate(() => window.__grid.getSelectedRowKeys());
    if (!sel.length) { console.log('no setRowSelection; skipping'); }
    const s0 = await state(page);
    await page.waitForTimeout(100);
    const b = await page.locator('[data-testid=delete]').boundingBox();
    if (how === 'touch') await page.touchscreen.tap(b.x + 10, b.y + 10);
    else { await page.mouse.move(b.x + 10, b.y + 10); await page.mouse.down(); await page.waitForTimeout(hold); await page.mouse.up(); }
    await page.waitForTimeout(500);
    const s = await state(page);
    const has995 = await page.evaluate(() => !!window.__rows.find((r) => r.id === 'exp-00995'));
    console.log(how.padEnd(12), 'selected', sel, 'before', JSON.stringify(sum(s0)), '\n   after', JSON.stringify(sum(s)), 'exp-00995 still in rows?', has995);
    for (const l of logs.filter((l) => l.type === 'error' || l.type === 'warning')) console.log('  ', l.type, l.text.slice(0, 200));
    await browser.close();
  }
})();
