const { open, gotoRoster } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await gotoRoster(page);
  const html = await page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row');
    const rh = document.querySelector('[class*="row-header-cell"]');
    return { row: row.outerHTML.slice(0, 1500), rh: rh && rh.outerHTML.slice(0, 600), rhParent: rh && rh.parentElement.outerHTML.slice(0, 400) };
  });
  console.log(JSON.stringify(html, null, 1));
  console.log(JSON.stringify(logs, null, 1));
  await page.screenshot({ path: '../shots/00-initial.png' });
  await browser.close();
})();
