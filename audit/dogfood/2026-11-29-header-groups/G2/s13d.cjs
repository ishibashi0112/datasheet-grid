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
  const dropInfo = () => page.evaluate(() => [...document.querySelectorAll('[role="dialog"] [class*="--drop"]')].map((e) => `${e.className.replace('ssg-chooser-row', '').trim()} "${e.textContent.trim()}" group=${e.closest('[data-chooser-group]')?.dataset.chooserGroup ?? '-'}`).join(' ; '));
  const scrollTop = () => page.evaluate(() => document.querySelector('[role="dialog"] .ssg-chooser-list').scrollTop);
  await page.evaluate(() => { const l = document.querySelector('[role="dialog"] .ssg-chooser-list'); l.scrollTop = 60; });
  await page.waitForTimeout(150);
  const rows = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] [data-chooser-row], [role="dialog"] .ssg-chooser-group-heading')].map((r) => { const b = r.getBoundingClientRect(); return `${Math.round(b.y)}-${Math.round(b.bottom)} ${r.textContent.trim().slice(0, 20)}`; }).slice(0, 10));
  console.log(rows.join('\n'), '\nlist', JSON.stringify(await page.evaluate(() => document.querySelector('[role="dialog"] .ssg-chooser-list').getBoundingClientRect())));
  const ownerRow = page.locator(`${P} [data-chooser-section="center"] > [data-chooser-row]`).first();
  const fb = await ownerRow.locator('.ssg-chooser-handle').boundingBox();
  await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2);
  await page.mouse.down();
  for (const dy of [5, 20, 40, 60, 80, 100, 115]) {
    await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2 + dy); await page.waitForTimeout(80);
    console.log(`dy=${dy} y=${Math.round(fb.y + fb.height / 2 + dy)} scroll=${await scrollTop()} drop: ${await dropInfo()}`);
  }
  await page.screenshot({ path: 'shots/13d-owner-q1.png', clip: { x: 1050, y: 140, width: 380, height: 430 } });
  await page.mouse.up(); await page.waitForTimeout(300);
  console.log('result', await order());
  await browser.close();
})();
