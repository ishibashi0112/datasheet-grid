const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  await page.click('.ssg-body-row[data-row-key="L-000001"] [data-ssg-col-key="name"]');
  await page.keyboard.press('Control+End');
  await page.waitForTimeout(500);
  await page.screenshot({ path: 'shots/02-end.png' });
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row--new, [data-ssg-new-row]')].map((r) => r.outerHTML.slice(0, 1500));
    return { rows, active: document.activeElement?.className };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
