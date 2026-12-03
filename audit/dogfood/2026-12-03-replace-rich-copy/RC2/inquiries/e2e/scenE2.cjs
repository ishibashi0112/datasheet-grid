const L = require('./lib.cjs');
(async () => {
  await L.resetServer();
  const { browser, page } = await L.open('/', { dsf: 2 });
  await (await L.cellLocator(page, 'INQ-00001', 'id')).click();
  await (await L.cellLocator(page, 'INQ-00014', 'customer')).click({ modifiers: ['Shift'] });
  await page.keyboard.press('Control+h');
  await page.waitForSelector(L.F.repl);
  await page.click(L.F.check);
  await page.fill(L.F.query, 'K.K.');
  await L.waitCount(page);
  await page.waitForTimeout(300);
  await L.shot(page, 'E-zoom.png', { clip: { x: 330, y: 170, width: 420, height: 130 } });
  const sel = await page.evaluate(() => {
    const h = window.__rc2.handle();
    return JSON.stringify(h.getSelection());
  });
  console.log('selection', sel);
  await browser.close();
})();
