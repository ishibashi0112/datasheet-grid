// Mobile: tap Save while a valid draft exists (Save enabled by another pending change).
const { open, reset, debug, state, cellR } = require('./lib');
(async () => {
  for (const mode of ['editor-open', 'editor-closed']) {
    await reset('never', 300);
    const { browser, page } = await open({ mobile: true });
    const k = page.keyboard;
    await page.evaluate(() => window.__grid.applyRows((prev) => prev.map((r) => (r.id === 'exp-00999' ? { ...r, memo: 'x' } : r))));
    await page.evaluate(() => window.__grid.focusNewRow());
    await page.evaluate(() => window.__grid.startEditing?.());
    await k.type('2026-11-30');
    await k.press('Tab'); await k.type('t'); await page.waitForTimeout(80); await k.press('Tab');
    await k.type('Valid draft'); await k.press('Tab'); await k.type('1234');
    if (mode === 'editor-closed') await k.press('Tab');
    const s0 = await state(page);
    const b = await page.locator('[data-testid=save]').boundingBox();
    await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(100);
    const payload = await page.evaluate(() => window.__lastPayload);
    await page.waitForTimeout(1500);
    const s = await state(page);
    console.log(mode, 'before tap newRow', s0.newRow, '| payload insert', JSON.stringify(payload?.insert.map((r) => r.description)), 'update', payload?.update.length, '| after save: added', s.changes.addedCount, 'status', await page.textContent('[data-testid=status]'));
    await browser.close();
  }
})();
