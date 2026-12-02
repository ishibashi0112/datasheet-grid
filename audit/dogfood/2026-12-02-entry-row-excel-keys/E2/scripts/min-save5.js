// Minimal: draft exists (editor closed), quick click on an outside button whose onClick calls getChanges(). Repeat.
const { open } = require('./lib');
(async () => {
  const { chromium } = require('playwright');
  for (const [how, hold] of [['mouse-quick', 0], ['mouse-60ms', 60], ['mouse-120ms', 120], ['touch', 0]]) {
    let hit = 0; const N = 8;
    for (let i = 0; i < N; i++) {
      const { browser, page } = await open({ path: '/min-save?v=lite-occ', mobile: how === 'touch' });
      const k = page.keyboard;
      await page.evaluate(() => document.querySelector('[data-ssg-new-row] [data-ssg-col-key=name]').scrollIntoView());
      await page.locator('[data-ssg-new-row] [data-ssg-col-key=name]').first().dblclick();
      await k.type('Cherry'); await k.press('Tab'); // draft exists, editor closed
      const b = await page.locator('[data-testid=save]').boundingBox();
      if (how === 'touch') await page.touchscreen.tap(b.x + 5, b.y + 5);
      else { await page.mouse.move(b.x + 5, b.y + 5); await page.mouse.down(); if (hold) await page.waitForTimeout(hold); await page.mouse.up(); }
      await page.waitForTimeout(300);
      const log = await page.textContent('[data-testid=log]');
      if (log.includes('addedCount=1')) hit++;
      await browser.close();
    }
    console.log(how.padEnd(12), `click handler saw the row: ${hit}/${N}`);
  }
})();
