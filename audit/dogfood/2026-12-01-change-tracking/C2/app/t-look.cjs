const { open, checkMarks, SHOTS } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('http://localhost:5622/?auto=0');
  await page.screenshot({ path: SHOTS + 'look-1.png' });
  const html = await page.evaluate(() => {
    const r = document.querySelector('.ssg-body-row');
    return r ? r.outerHTML.slice(0, 1500) : 'none';
  });
  console.log(html);
  console.log(await checkMarks(page, 'initial'));
  console.log(logs.join('\n'));
  await browser.close();
})();
