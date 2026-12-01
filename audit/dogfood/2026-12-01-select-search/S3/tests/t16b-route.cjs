const { launch, BASE, cellOf, popoverInfo, probe } = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page } = await launch();
  await page.goto(BASE + '/employees');
  await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
  await page.waitForTimeout(1000);
  await cellOf(page, 'E00005', 'managerId').click();
  const t0 = Date.now();
  await page.keyboard.type('yamada', { delay: 250 });
  let elapsed = null;
  for (let i = 0; i < 60; i += 1) {
    const pi = await popoverInfo(page);
    if (pi.optionCount && pi.options[0].text.includes('山田') && !pi.status.length) { elapsed = Date.now() - t0; break; }
    await page.waitForTimeout(100);
  }
  log('route handler: results after', elapsed, 'ms; calls', JSON.stringify((await probe(page)).loadCalls.map((c) => c.query)), 'aborts', (await probe(page)).aborts);
  await browser.close();
})();
