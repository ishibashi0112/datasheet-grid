// Timeline of the draft commit vs. the Save click.
const { open, reset, debug, state, cellR } = require('./lib');
(async () => {
  for (const [mode, holdMs] of [['editor-open', 0], ['editor-open', 100], ['editor-closed', 0], ['editor-closed', 100]]) {
    await reset('never', 300);
    const { browser, page } = await open({});
    const k = page.keyboard;
    await (await cellR(page, 'exp-00999', 'memo')).click();
    await k.press('F2'); await k.type('x'); await k.press('Enter');
    await page.evaluate(() => window.__grid.focusNewRow());
    await k.press('Tab'); await k.type('t'); await page.waitForTimeout(80); await k.press('Tab');
    await k.type('Valid draft'); await k.press('Tab'); await k.type('1234');
    if (mode === 'editor-closed') await k.press('Tab');
    await page.evaluate(() => {
      window.__tl = [];
      const t0 = performance.now();
      const rec = (type) => window.__tl.push(`${type}@${Math.round(performance.now() - t0)} added=${window.__grid.getChanges().addedCount} rows=${window.__rows.length} new=${document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row')}`);
      for (const t of ['pointerdown', 'mousedown', 'focusout', 'pointerup', 'mouseup', 'click']) document.addEventListener(t, () => rec(t), true);
      let n = 0; const loop = () => { rec('raf'); if (++n < 8) requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    });
    const b = await page.locator('[data-testid=save]').boundingBox();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down(); await page.waitForTimeout(holdMs); await page.mouse.up();
    await page.waitForTimeout(100);
    const payload = await page.evaluate(() => window.__lastPayload);
    const tl = await page.evaluate(() => window.__tl);
    console.log(`\n${mode} hold=${holdMs}ms payload.insert=${payload?.insert.length}`);
    console.log('  ' + tl.filter((x) => !x.startsWith('raf') || true).slice(0, 18).join('\n  '));
    await page.waitForTimeout(1200);
    await browser.close();
  }
})();
