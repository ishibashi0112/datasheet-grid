const { open, shot, domRows } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.click('[data-testid=add]');
  await page.waitForTimeout(500);
  await shot(page, '01-focusNewRow');
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row--new')];
    return rows.map((r) => r.outerHTML.slice(0, 2500));
  });
  console.log(info.join('\n\n'));
  console.log(await page.evaluate(() => document.activeElement?.className + ' ' + document.activeElement?.tagName));
  console.log(logs.join('\n'));
  await browser.close();
})();
