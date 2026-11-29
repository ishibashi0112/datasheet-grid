const { open, BASE } = require('./lib.cjs');
(async () => {
  for (const q of ['?groups=0', '?groups=1']) {
    const { browser, page, logs } = await open();
    await page.goto(BASE + '/repro/pin' + q);
    await page.waitForSelector('.ssg-body-cell');
    await page.waitForTimeout(1500);
    const errs = logs.filter((l) => /Hydration|hydrat/i.test(l));
    console.log(q, 'hydration errors:', errs.length, errs.map((e) => e.slice(0, 120)));
    await browser.close();
  }
})();
