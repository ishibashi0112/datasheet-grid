// Only a draft is pending: the app's Save button (gated on onChangesChange counts) is disabled.
const { open, reset, debug, state, SHOTS } = require('./lib');
(async () => {
  for (const mode of ['editor-open', 'editor-closed']) {
    await reset('never', 300);
    const { browser, page, logs } = await open({});
    const k = page.keyboard;
    await page.evaluate(() => window.__grid.focusNewRow());
    await k.press('Tab'); await k.type('t'); await page.waitForTimeout(80); await k.press('Tab');
    await k.type('Valid draft'); await k.press('Tab'); await k.type('1234');
    if (mode === 'editor-closed') await k.press('Tab');
    const disabled = await page.$eval('[data-testid=save]', (b) => b.disabled);
    if (mode === 'editor-open') await page.screenshot({ path: `${SHOTS}/f12-save-disabled.png`, clip: { x: 0, y: 0, width: 1280, height: 120 } });
    const b = await page.locator('[data-testid=save]').boundingBox();
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); // real click on the (disabled) button
    await page.waitForTimeout(200);
    const s1 = await state(page);
    const disabled2 = await page.$eval('[data-testid=save]', (b) => b.disabled);
    const payload1 = await page.evaluate(() => window.__lastPayload);
    console.log(mode, '| save disabled before click:', disabled, '| after 1st click: added', s1.changes.addedCount, 'newRow', s1.newRow, 'save disabled', disabled2, 'payload sent', !!payload1, 'focus', s1.focus);
    await browser.close();
  }
})();
