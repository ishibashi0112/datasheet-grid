const { open, gotoRoster, cell, BASE } = require('./lib.cjs');
const { mk } = require('./common.cjs');
const out = [];
const { log, cmp } = mk(out);
async function edit(page, rk, ck, text) { await (await cell(page, rk, ck)).click(); await page.keyboard.type(text); await page.keyboard.press('Enter'); }
(async () => {
  for (const q of ['', '?sync=applyRows']) {
    const { browser, page, logs } = await open();
    await gotoRoster(page, '/employees' + q);
    let refreshes = 0;
    page.on('request', (r) => { if (r.url().includes('/employees') && r.headers()['rsc']) refreshes++; });
    await edit(page, 'E00005', 'nameEn', 'Kept by Activity');
    log(q || 'overlay', 'canUndo before', await page.evaluate(() => window.__grid.canUndo()));
    await page.click('#nav-about');
    await page.waitForURL('**/about');
    await page.waitForTimeout(800);
    await page.goBack();
    await page.waitForSelector('.ssg-body-cell');
    await page.waitForTimeout(1500);
    log(q || 'overlay', 'canUndo after back', await page.evaluate(() => window.__grid.canUndo()), 'rsc requests for /employees:', refreshes, 'url', page.url());
    await cmp(page, 'after back');
    await browser.close();
  }
})();
