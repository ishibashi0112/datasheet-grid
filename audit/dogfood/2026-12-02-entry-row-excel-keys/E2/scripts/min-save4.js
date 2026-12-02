const { open } = require('./lib');
const rowsNow = (page) => page.evaluate(() => [...document.querySelectorAll('[role=row][data-row-key][data-pane=center], [role=row][data-row-key]:not([data-pane])')].map((r) => r.getAttribute('data-row-key') + ':' + [...r.querySelectorAll('[data-ssg-col-key]')].map((c) => c.textContent).join('|') + (r.hasAttribute('data-ssg-new-row') ? '(' + r.getAttribute('data-ssg-new-row') + ')' : '')).join(', '));
(async () => {
  for (const v of ['lite-occ', '']) {
    const { browser, page, logs } = await open({ path: '/min-save?v=' + v });
    const k = page.keyboard;
    await page.locator('[data-ssg-new-row] [data-ssg-col-key=name]').first().click();
    await k.press('Tab');
    await k.type('Cherry');
    console.log(v || 'full', 'editing note on empty new row:', await rowsNow(page));
    await k.press('Tab');
    await page.waitForTimeout(400);
    console.log(v || 'full', 'after Tab from last column:', await rowsNow(page));
    const ch = await page.evaluate(() => document.querySelector('[data-testid=log]').textContent);
    const active = await page.evaluate(() => { const a = document.querySelector('[id$="-active-cell"]'); return a ? a.closest('[role=row]')?.getAttribute('data-row-key') + '/' + a.getAttribute('data-ssg-col-key') : null; });
    console.log('  active', active, 'focus', await page.evaluate(() => document.activeElement?.className));
    // Enter variant: type in the 2nd column of an empty new row and press Enter
    await page.locator('[data-ssg-new-row] [data-ssg-col-key=note]').first().click();
    await k.type('Durian');
    await k.press('Enter');
    await page.waitForTimeout(400);
    console.log(v || 'full', 'type in note of empty new row + Enter:', await rowsNow(page));
    for (const l of logs.filter((l) => l.type === 'error' || l.type === 'warning')) console.log('  ', l.type, l.text.slice(0, 200));
    await browser.close();
  }
})();
