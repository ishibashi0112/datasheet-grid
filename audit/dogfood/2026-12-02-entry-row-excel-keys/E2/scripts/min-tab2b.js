const { open } = require('./lib');
const snap = (page) => page.evaluate(() => ({ rows: window.__rows.map((r) => r.name + ':' + (r.qty ?? '')).join(','), ae: document.activeElement?.tagName + '.' + document.activeElement?.className + (document.activeElement?.dataset?.testid ?? ''), active: (() => { const a = document.querySelector('[id$="-active-cell"]'); return a ? a.closest('[role=row]')?.getAttribute('data-row-key') + '/' + a.getAttribute('data-ssg-col-key') : null; })(), newRow: document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row') }));
(async () => {
  for (const path of ['/min-full', '/min?v=ro']) {
    const { browser, page } = await open({ path });
    const k = page.keyboard;
    await page.evaluate(() => window.__grid.focusNewRow());
    await k.type('Durian'); await k.press('Tab'); await k.type('4'); await k.press('Tab');
    console.log(path, 'draft, on read-only last col:', JSON.stringify(await snap(page)));
    await k.press('Tab');
    await page.waitForTimeout(200);
    console.log(path, ' Tab ->', JSON.stringify(await snap(page)));
    // Enter on the read-only last column of a draft
    await page.evaluate(() => window.__grid.focusNewRow());
    await k.type('Elder'); await k.press('Tab'); await k.press('Tab');
    await k.press('Enter');
    await page.waitForTimeout(200);
    console.log(path, ' draft, Enter on read-only col ->', JSON.stringify(await snap(page)));
    await browser.close();
  }
})();
