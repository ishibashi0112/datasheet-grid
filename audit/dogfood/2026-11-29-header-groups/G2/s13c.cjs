const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open(undefined, { viewport: { width: 1440, height: 1000 } });
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  const owner = page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'Owner' });
  const ob = await owner.boundingBox();
  await page.mouse.move(ob.x + ob.width / 2, ob.y + ob.height / 2); await page.waitForTimeout(150);
  await owner.locator('button').last().click(); await page.waitForTimeout(300);
  await page.locator('.ssg-menu-panel').getByText('Choose columns').click(); await page.waitForTimeout(500);
  const P = '[role="dialog"]';
  const order = async () => (await g('return grid.getState().columns')).map((c) => c.key).join(',');
  const dropInfo = () => page.evaluate(() => [...document.querySelectorAll('[role="dialog"] [class*="--drop"]')].map((e) => `${e.className.replace('ssg-chooser-row', '').trim()} "${e.textContent.trim()}" group=${e.closest('[data-chooser-group]')?.dataset.chooserGroup ?? '-'}`).join(' ; '));
  const listH = await page.evaluate(() => document.querySelector('[role="dialog"] .ssg-chooser-list').getBoundingClientRect().height);
  console.log('list height', listH);
  const doDrag = async (fromSel, toSel, frac, name) => {
    const from = page.locator(fromSel).first();
    await page.evaluate((s) => { const el = document.querySelector(s); el.scrollIntoView({ block: 'center' }); }, fromSel);
    await page.waitForTimeout(150);
    const fb = await from.locator('.ssg-chooser-handle').boundingBox();
    await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2);
    await page.mouse.down();
    await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2 + 4); await page.waitForTimeout(60);
    const tb = await page.locator(toSel).first().boundingBox();
    const ty = tb.y + tb.height * frac;
    for (let i = 1; i <= 10; i++) { await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2 + (ty - fb.y - fb.height / 2) * i / 10); await page.waitForTimeout(40); }
    await page.waitForTimeout(150);
    const info = await dropInfo();
    await page.screenshot({ path: `shots/${name}.png`, clip: { x: 1050, y: 140, width: 380, height: 560 } });
    await page.mouse.up(); await page.waitForTimeout(300);
    console.log(`${name}: drop indicator = ${info}\n   result = ${await order()}`);
  };
  const colRow = (grp, label) => `${P} [data-chooser-group="${grp}"] > .ssg-chooser-group-items > [data-chooser-row]:has(.ssg-chooser-label)`;
  // owner -> middle of Q2 Actual
  await doDrag(`${P} [data-chooser-section="center"] > [data-chooser-row]`, `${P} [data-chooser-group="q2"] > .ssg-chooser-group-items > [data-chooser-row]:nth-child(2)`, 0.3, '13c-owner-into-q2');
  // notes (last center) -> inside Q4
  await doDrag(`${P} [data-chooser-section="center"] > [data-chooser-row]:last-child`, `${P} [data-chooser-group="q4"] > .ssg-chooser-group-items > [data-chooser-row]:nth-child(2)`, 0.3, '13c-notes-into-q4');
  await browser.close();
})();
