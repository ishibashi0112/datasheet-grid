// First edit of an empty new row with the editor still open, then the user leaves: where does the value go?
const { open } = require('./lib');
const rowsNow = (page) => page.evaluate(() => [...document.querySelectorAll('[role=row][data-row-key]')].filter((r) => r.querySelector('[data-ssg-col-key=name]')).map((r) => r.getAttribute('data-row-key') + ':' + r.querySelector('[data-ssg-col-key=name]').textContent + (r.hasAttribute('data-ssg-new-row') ? '(' + r.getAttribute('data-ssg-new-row') + ')' : '')).join(', '));
(async () => {
  for (const leave of ['click-button', 'click-other-row', 'click-page-blank', 'Tab-out(last col)']) {
    const { browser, page } = await open({ path: '/min-save?v=lite-occ' });
    const k = page.keyboard;
    await page.locator('[data-ssg-new-row] [data-ssg-col-key=name]').first().click();
    if (leave === 'Tab-out(last col)') { await k.press('Tab'); }
    await k.type('Cherry');
    if (leave === 'click-button') await page.mouse.click(...Object.values(await page.locator('[data-testid=save]').boundingBox()).slice(0, 2).map((v) => v + 5));
    if (leave === 'click-other-row') await page.locator('[role=row][data-row-key="a"] [data-ssg-col-key=note]').first().click();
    if (leave === 'click-page-blank') await page.mouse.click(600, 600);
    if (leave === 'Tab-out(last col)') await k.press('Tab');
    await page.waitForTimeout(600);
    const ae = await page.evaluate(() => document.activeElement?.tagName + '.' + document.activeElement?.className);
    console.log(leave.padEnd(18), '| after 600ms:', await rowsNow(page), '| button:', await page.textContent('[data-testid=save]'), '| focus', ae);
    await browser.close();
  }
})();
