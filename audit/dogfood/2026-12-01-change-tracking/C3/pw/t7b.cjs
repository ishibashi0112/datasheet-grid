const { open, gotoRoster, cell } = require('./lib.cjs');
const { mk } = require('./common.cjs');
const out = [];
const { log, cmp, menuItems } = mk(out);
async function edit(page, rk, ck, text) {
  await (await cell(page, rk, ck)).click();
  await page.keyboard.type(text);
  await page.keyboard.press('Enter');
}
(async () => {
  const { browser, page, logs } = await open();
  await gotoRoster(page);
  await edit(page, 'E00001', 'nameEn', 'X');
  await edit(page, 'E00004', 'name', 'Test');
  await (await cell(page, 'E00004', 'name')).hover();
  await page.waitForTimeout(900);
  log('tips', await page.evaluate(() => [...document.querySelectorAll('.ssg-tooltip')].map((t) => t.textContent)));
  await (await cell(page, 'E00001', 'nameEn')).click({ button: 'right' });
  for (const ms of [100, 300, 800]) {
    await page.waitForTimeout(ms);
    log('after', ms, await menuItems(page), await page.evaluate(() => document.querySelectorAll('.ssg-menu-panel').length));
  }
  await page.screenshot({ path: '../shots/32-ctx-debug.png' });
  log('LOGS', logs.filter((l) => l.type !== 'log' && l.type !== 'info'));
  await browser.close();
})();
