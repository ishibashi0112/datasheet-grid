const L = require('./lib.cjs');
(async () => {
  for (const scheme of ['dark', 'light']) {
    await L.resetServer();
    const { browser, page } = await L.open('/', { colorScheme: scheme, dsf: 2 });
    await (await L.cellLocator(page, 'INQ-00002', 'subject')).click();
    await (await L.cellLocator(page, 'INQ-00010', 'customer')).click({ modifiers: ['Shift'] });
    await page.keyboard.press('Control+h');
    await page.waitForSelector(L.F.repl);
    await page.click(L.F.check);
    await page.fill(L.F.query, 'Works');
    await L.waitCount(page);
    await page.mouse.move(10, 10);
    await page.waitForTimeout(600);
    await L.shot(page, `scope-${scheme}.png`, { clip: { x: 180, y: 180, width: 640, height: 300 } });
    // sample pixels inside & outside
    await browser.close();
  }
})();
