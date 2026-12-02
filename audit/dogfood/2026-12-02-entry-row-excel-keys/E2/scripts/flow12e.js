// Existing row: editor open, quick-click Save. Is the edited value in this save?
const { open, reset, state, cellR } = require('./lib');
(async () => {
  for (const how of ['mouse-quick', 'mouse-100ms', 'touch']) {
    await reset('never', 300);
    const { browser, page } = await open({ mobile: how === 'touch' });
    const k = page.keyboard;
    await page.evaluate(() => window.__grid.applyRows((prev) => prev.map((r) => (r.id === 'exp-00998' ? { ...r, memo: 'enable save' } : r))));
    await (await cellR(page, 'exp-00999', 'description')).dblclick();
    await k.press('Control+A'); await k.type('Edited in open editor');
    const b = await page.locator('[data-testid=save]').boundingBox();
    if (how === 'touch') await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    else { await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); if (how === 'mouse-100ms') await page.waitForTimeout(100); await page.mouse.up(); }
    await page.waitForTimeout(100);
    const payload = await page.evaluate(() => window.__lastPayload);
    await page.waitForTimeout(1200);
    const s = await state(page);
    console.log(how, '| payload update', JSON.stringify(payload?.update.map((u) => `${u.id}:${u.columnKeys}`)), '| after: unsaved', JSON.stringify(s.changes.rows.map((c) => `${c.rowKey}:${c.columnKeys}`)));
    await browser.close();
  }
})();
