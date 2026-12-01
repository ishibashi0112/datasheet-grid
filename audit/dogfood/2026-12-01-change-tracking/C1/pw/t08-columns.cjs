const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  await L.typeInto(page, 'P-00002', 'stock', '1');
  await L.typeInto(page, 'P-00003', 'price', '2');
  await L.checkMarks(page, 'edited');
  // a) hidden
  await page.evaluate(() => window.__cols.set(window.__cols.base.map((c) => (c.key === 'stock' ? { ...c, visible: false } : c))));
  await page.waitForTimeout(300);
  await L.checkMarks(page, 'a) stock hidden');
  log('a) changes', (await L.changes(page)).rows.map((r) => [r.k, r.cols]));
  await page.evaluate(() => window.__cols.set(window.__cols.base));
  await page.waitForTimeout(300);
  await L.checkMarks(page, 'a) stock shown');
  // b) removed from columns
  await page.evaluate(() => window.__cols.set(window.__cols.base.filter((c) => c.key !== 'stock')));
  await page.waitForTimeout(300);
  await L.checkMarks(page, 'b) stock removed');
  log('b) changes', (await L.changes(page)).rows.map((r) => [r.k, r.cols]));
  await page.evaluate(() => window.__cols.set(window.__cols.base));
  await page.waitForTimeout(300);
  await L.checkMarks(page, 'b) stock restored');
  log('b) changes after restore', (await L.changes(page)).rows.map((r) => [r.k, r.cols]));
  // c) 列メニューで隠す(UI)
  const hdr = page.locator('.ssg-header-cell', { hasText: '単価' }).first();
  const hb = await hdr.boundingBox();
  await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2, { button: 'right' }); await page.waitForTimeout(300);
  log('menu', await page.locator('.ssg-menu-panel').first().innerText());
  await browser.close();
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
})();
