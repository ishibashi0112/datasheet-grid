const { launch, BASE, cellOf, rowOf, changeCount } = require('./lib.cjs');
(async () => {
  {
    const { browser, page, logs } = await launch();
    await page.goto(BASE + '/min5');
    await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
    await page.waitForTimeout(1000);
    logs.filter((l) => !/DevTools|HMR|Fast Refresh/.test(l.text)).forEach((l) => console.log('min5 LOG', l.type, l.text));
    await browser.close();
  }
  {
    const { browser, page, logs } = await launch();
    await page.goto(BASE + '/employees-basic');
    await page.waitForSelector('.ssg-body-cell', { timeout: 60000 });
    await page.waitForTimeout(800);
    await cellOf(page, 'E00005', 'office').dblclick();
    await page.waitForTimeout(200);
    await page.locator('.ssg-select-editor-popover [role=option]', { hasText: 'London' }).click();
    await page.waitForTimeout(200);
    const r = await rowOf(page, 'E00005');
    console.log('basic fillRow office', r.office, r.officeCode, r.timezone, 'changes', await changeCount(page));
    await browser.close();
  }
})();
