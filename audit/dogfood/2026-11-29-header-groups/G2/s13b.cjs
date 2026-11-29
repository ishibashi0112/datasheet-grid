const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  const owner = page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'Owner' });
  const ob = await owner.boundingBox();
  await page.mouse.move(ob.x + ob.width / 2, ob.y + ob.height / 2); await page.waitForTimeout(150);
  await owner.locator('button').last().click(); await page.waitForTimeout(300);
  await page.locator('.ssg-menu-panel').getByText('Choose columns').click(); await page.waitForTimeout(500);
  const P = '[role="dialog"]';
  const order = async () => (await g('return grid.getState().columns')).map((c) => c.key).join(',');
  const ownerRow = page.locator(`${P} [data-chooser-section="center"] > [data-chooser-row]`, { hasText: 'Owner' });
  // scroll list so owner is at the top
  await page.evaluate(() => { const l = document.querySelector('[role="dialog"] .ssg-chooser-list'); const o = [...l.querySelectorAll('[data-chooser-row]')].find((r) => r.textContent.includes('Owner')); l.scrollTop = o.offsetTop - l.offsetTop - 4; });
  await page.waitForTimeout(200);
  const tgt = page.locator(`${P} [data-chooser-group="q1"] > .ssg-chooser-group-items > [data-chooser-row]`, { hasText: 'Actual' });
  const fb = await ownerRow.locator('.ssg-chooser-handle').boundingBox();
  const tb = await tgt.boundingBox();
  console.log('owner handle', JSON.stringify(fb), 'q1 Actual row', JSON.stringify(tb));
  await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2);
  await page.mouse.down();
  const ty = tb.y + tb.height / 2;
  for (let i = 1; i <= 10; i++) { await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2 + (ty - fb.y - fb.height / 2) * i / 10); await page.waitForTimeout(40); }
  await page.waitForTimeout(150);
  await page.screenshot({ path: 'shots/13b-owner-over-q1actual.png', clip: { x: 1050, y: 140, width: 380, height: 430 } });
  const ind = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] [class*="indicator"], [role="dialog"] [class*="drop"]')].map((e) => `${e.className} ${JSON.stringify(e.getBoundingClientRect())}`));
  console.log('indicators', ind.join('\n'));
  await page.mouse.up();
  await page.waitForTimeout(300);
  console.log('after:', await order());
  await browser.close();
})();
