const { open } = require('./lib');
const rowsNow = (page) => page.evaluate(() => [...document.querySelectorAll('[role=row][data-row-key]')].filter((r) => r.querySelector('[data-ssg-col-key=name]')).map((r) => r.getAttribute('data-row-key') + ':' + r.querySelector('[data-ssg-col-key=name]').textContent + (r.hasAttribute('data-ssg-new-row') ? '(' + r.getAttribute('data-ssg-new-row') + ')' : '')).join(', '));
(async () => {
  for (const v of ['', 'lite', 'occ', 'lite-occ', 'lite-occ-sel']) for (const editor of ['open', 'closed']) {
    const { browser, page } = await open({ path: '/min-save?v=' + v });
    const k = page.keyboard;
    await page.locator('[data-ssg-new-row] [data-ssg-col-key=name]').first().click();
    await k.type('Cherry');
    if (editor === 'closed') await k.press('Tab');
    const b = await page.locator('[data-testid=save]').boundingBox();
    await page.mouse.move(b.x + 5, b.y + 5); await page.mouse.down(); await page.mouse.up();
    await page.waitForTimeout(500);
    console.log(`v=${(v || 'full').padEnd(13)} editor=${editor.padEnd(6)}`, (await page.textContent('[data-testid=log]')).replace(/\n/g, ' / '), '| after 500ms:', await rowsNow(page));
    await browser.close();
  }
})();
