const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open('http://localhost:5602/repro.html?case=panel', { viewport: { width: 900, height: 700 } });
  const g = (fn) => page.evaluate((fn) => new Function('grid', fn)(window.__grid), fn);
  const order = async () => (await g('return grid.getState().columns')).map((c) => c.key).join(',');
  const hdr = page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'A' }).first();
  const hb = await hdr.boundingBox();
  await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2); await page.waitForTimeout(200);
  await hdr.locator('button').last().click(); await page.waitForTimeout(300);
  await page.locator('.ssg-menu-panel').getByText('列の表示').click(); await page.waitForTimeout(500);
  const P = '[role="dialog"]';
  const dropInfo = () => page.evaluate(() => [...document.querySelectorAll('[role="dialog"] [class*="--drop"]')].map((e) => `${e.className.replace('ssg-chooser-row', '').trim()} "${e.textContent.trim()}"`).join(' ; '));
  const drag = async (fromLabel, toLabel, frac, name) => {
    const fr = page.locator(`${P} [data-chooser-row]`, { hasText: new RegExp(`^${fromLabel}$`) }).first();
    const fb = await fr.locator('.ssg-chooser-handle').boundingBox();
    const tb = await page.locator(`${P} [data-chooser-row], ${P} .ssg-chooser-group-heading`, { hasText: new RegExp(`^${toLabel}$`) }).first().boundingBox();
    await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2); await page.mouse.down();
    const ty = tb.y + tb.height * frac;
    for (let i = 1; i <= 10; i++) { await page.mouse.move(fb.x + fb.width / 2, fb.y + fb.height / 2 + (ty - fb.y - fb.height / 2) * i / 10); await page.waitForTimeout(40); }
    await page.waitForTimeout(150);
    const info = await dropInfo();
    await page.screenshot({ path: `shots/${name}.png`, clip: { x: 500, y: 100, width: 400, height: 380 } });
    await page.mouse.up(); await page.waitForTimeout(300);
    console.log(`${name}: ${fromLabel} → ${toLabel}@${frac}: indicator=${info} | result=${await order()}`);
  };
  await drag('A', 'B', 0.3, 'r02b-A-over-B-top');
  await drag('A', 'Q', 0.5, 'r02b-A-over-Q');
  await drag('E', 'D', 0.4, 'r02b-E-over-D');
  await browser.close();
})();
