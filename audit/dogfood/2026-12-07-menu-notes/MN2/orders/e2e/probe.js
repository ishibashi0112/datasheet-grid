const { launch, gotoGrid, SHOTS } = require('./lib');
(async () => {
  const { browser, page, logs } = await launch();
  await gotoGrid(page, process.argv[2] || '/orders');
  const html = await page.evaluate(() => {
    const r = document.querySelector('.ssg-body-row');
    return r ? r.outerHTML.slice(0, 1500) : null;
  });
  console.log(html);
  await page.screenshot({ path: `${SHOTS}/probe.png` });
  console.log(logs.join('\n'));
  await browser.close();
})();
