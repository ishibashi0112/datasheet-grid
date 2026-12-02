const { open } = require('./lib');
const snap = (page) => page.evaluate(() => ({ rows: window.__rows.map((r) => r.name).join(','), ae: document.activeElement?.tagName + (document.activeElement?.textContent?.slice(0, 12) ?? ''), active: (() => { const a = document.querySelector('[id$="-active-cell"]'); return a ? a.closest('[role=row]')?.getAttribute('data-row-key') + '/' + a.getAttribute('data-ssg-col-key') : null; })(), newRow: [...document.querySelectorAll('[data-ssg-new-row]')].map((e) => e.getAttribute('data-ssg-new-row')).join('|'), editor: !!document.querySelector('.ssg-shell input, .ssg-shell textarea') }));
(async () => {
  for (const path of ['/min-full', '/min?v=ro']) {
    const { browser, page } = await open({ path });
    const k = page.keyboard;
    console.log(path, 'start', JSON.stringify(await snap(page)));
    await page.evaluate(() => window.__grid.focusNewRow());
    await k.type('Elder'); await k.press('Tab');
    console.log(' typed Elder + Tab', JSON.stringify(await snap(page)));
    await k.press('Tab');
    console.log(' Tab (to read-only last col)', JSON.stringify(await snap(page)));
    await k.press('Enter'); await page.waitForTimeout(200);
    console.log(' Enter', JSON.stringify(await snap(page)));
    await k.press('Enter'); await page.waitForTimeout(200);
    console.log(' Enter again', JSON.stringify(await snap(page)));
    await browser.close();
  }
})();
