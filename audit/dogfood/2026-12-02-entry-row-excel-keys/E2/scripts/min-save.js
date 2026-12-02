const { open } = require('./lib');
const rowsNow = (page) => page.evaluate(() => [...document.querySelectorAll('[role=row][data-row-key]')].filter((r) => r.querySelector('[data-ssg-col-key=name]')).map((r) => r.getAttribute('data-row-key') + ':' + r.querySelector('[data-ssg-col-key=name]').textContent + (r.hasAttribute('data-ssg-new-row') ? '(' + r.getAttribute('data-ssg-new-row') + ')' : '')).join(', '));
(async () => {
  for (const prior of [false, true]) for (const editor of ['open', 'closed']) for (const how of ['mouse-quick', 'mouse-100ms', 'touch']) {
    const { browser, page } = await open({ path: '/min-save', mobile: how === 'touch' });
    const k = page.keyboard;
    await page.evaluate(() => document.querySelector('[data-ssg-new-row] [data-ssg-col-key=name]').scrollIntoView());
    const c = await page.locator('[data-ssg-new-row] [data-ssg-col-key=name]').first().boundingBox();
    if (how === 'touch') { await page.touchscreen.tap(c.x + 5, c.y + 5); } else await page.mouse.click(c.x + 5, c.y + 5);
    if (prior) { await k.type('Banana'); await k.press('Enter'); await page.waitForTimeout(100); }
    await k.type('Cherry');
    if (editor === 'closed') await k.press('Tab');
    const b = await page.locator('[data-testid=save]').boundingBox();
    if (how === 'touch') await page.touchscreen.tap(b.x + 5, b.y + 5);
    else { await page.mouse.move(b.x + 5, b.y + 5); await page.mouse.down(); if (how === 'mouse-100ms') await page.waitForTimeout(100); await page.mouse.up(); }
    await page.waitForTimeout(500);
    console.log(`prior=${prior} editor=${editor} ${how.padEnd(12)}`, (await page.textContent('[data-testid=log]')).replace(/\n/g, ' / '), '| after 500ms:', await rowsNow(page));
    await browser.close();
  }
})();
