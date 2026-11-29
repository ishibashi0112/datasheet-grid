const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open('http://localhost:5602/repro.html?case=panel', { viewport: { width: 900, height: 700 } });
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  const order = async () => (await g('return grid.getState().columns')).map((c) => c.key).join(',');
  // open tool panel via column menu of A
  const hdr = page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'A' }).first();
  const hb = await hdr.boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.waitForTimeout(200);
  await hdr.locator('button').last().click(); await page.waitForTimeout(300);
  await page.locator('.ssg-menu-panel').getByText('列の表示').click(); await page.waitForTimeout(500);
  const P = '[role="dialog"]';
  const rowsInfo = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] [data-chooser-row], [role="dialog"] .ssg-chooser-group-heading')].map((r) => { const b = r.getBoundingClientRect(); return `${Math.round(b.y)}-${Math.round(b.bottom)} x=${Math.round(b.x)} "${r.textContent.trim()}"`; }));
  console.log(rowsInfo.join('\n'));
  const dropInfo = () => page.evaluate(() => [...document.querySelectorAll('[role="dialog"] [class*="--drop"]')].map((e) => `${e.className.replace('ssg-chooser-row', '').trim()} "${e.textContent.trim()}"`).join(' ; '));
  const aRow = page.locator(`${P} [data-chooser-row]`, { hasText: 'A' }).first();
  const ab = await aRow.locator('.ssg-chooser-handle').boundingBox();
  const cRow = page.locator(`${P} [data-chooser-row]`, { hasText: 'C' }).first();
  const cb = await cRow.boundingBox();
  await page.mouse.move(ab.x + ab.width / 2, ab.y + ab.height / 2);
  await page.mouse.down();
  const ty = cb.y + cb.height * 0.7;
  for (let i = 1; i <= 10; i++) { await page.mouse.move(ab.x + ab.width / 2, ab.y + ab.height / 2 + (ty - ab.y - ab.height / 2) * i / 10); await page.waitForTimeout(40); }
  await page.waitForTimeout(150);
  console.log('dragging A over lower half of C: indicator =', await dropInfo());
  await page.screenshot({ path: 'shots/r02-panel-A-over-C.png' });
  await page.mouse.up(); await page.waitForTimeout(300);
  console.log('result', await order());
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // header drag for comparison: A header over C header
  const ah = await page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'A' }).first().boundingBox();
  const ch = await page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'C' }).first().boundingBox();
  await page.mouse.move(ah.x + 30, ah.y + ah.height / 2); await page.waitForTimeout(200);
  const grip = await page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'A' }).first().locator('.ssg-header-grip').boundingBox();
  console.log('grip', JSON.stringify(grip));
  const sx = grip ? grip.x + grip.width / 2 : ah.x + 30, sy = grip ? grip.y + grip.height / 2 : ah.y + ah.height / 2;
  await page.mouse.move(sx, sy); await page.mouse.down();
  const tx = ch.x + ch.width * 0.6;
  for (let i = 1; i <= 10; i++) { await page.mouse.move(sx + (tx - sx) * i / 10, sy); await page.waitForTimeout(40); }
  await page.waitForTimeout(150);
  const line = await page.evaluate(() => [...document.querySelectorAll('[class*="drop-indicator"], [class*="drag-line"], [class*="col-drag"], [class*="reorder"]')].map((e) => `${e.className} x=${Math.round(e.getBoundingClientRect().x)}`).join(' ; '));
  console.log('header drag indicator:', line, ' C header x', Math.round(ch.x), 'B header?', JSON.stringify(await page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'B' }).first().boundingBox()));
  await page.screenshot({ path: 'shots/r02-header-A-over-C.png', clip: { x: 0, y: 0, width: 900, height: 200 } });
  await page.mouse.up(); await page.waitForTimeout(300);
  console.log('result', await order());
  await browser.close();
})();
