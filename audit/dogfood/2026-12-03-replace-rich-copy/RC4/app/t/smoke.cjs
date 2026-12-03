const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.waitForTimeout(800);
  console.log(await shot(page, '01-initial'));
  const info = await page.evaluate(() => ({
    rows: window.__app.rows().length,
    grids: document.querySelectorAll('.ssg-root').length,
    findBar: !!document.querySelector('.ssg-find-bar'),
  }));
  console.log(info);
  console.log(logs.join('\n'));
  await browser.close();
})();
