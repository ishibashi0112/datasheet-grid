// Save enabled (another change pending) + valid draft with editor open: is the draft in the same save?
const { open, reset, debug, state, cellR } = require('./lib');
(async () => {
  for (const mode of ['editor-open', 'editor-closed']) {
    await reset('never', 300);
    const { browser, page } = await open({});
    const k = page.keyboard;
    await (await cellR(page, 'exp-00999', 'memo')).click();
    await k.press('F2'); await k.type('x'); await k.press('Enter');
    await page.evaluate(() => window.__grid.focusNewRow());
    await k.press('Tab'); await k.type('t'); await page.waitForTimeout(80); await k.press('Tab');
    await k.type('Valid draft'); await k.press('Tab'); await k.type('1234');
    if (mode === 'editor-closed') await k.press('Tab');
    const b = await page.locator('[data-testid=save]').boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
    await page.waitForTimeout(100);
    const payload = await page.evaluate(() => window.__lastPayload);
    await page.waitForTimeout(1500);
    const s = await state(page);
    console.log(mode, 'payload insert', JSON.stringify(payload?.insert.map((r) => `${r.description}|${r.amount}`)), 'update', payload?.update.length, '| after: added', s.changes.addedCount, 'cells', s.changes.cellCount, '| server rows', (await debug({ action: 'dump' })).count);
    await browser.close();
  }
})();
