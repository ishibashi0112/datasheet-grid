const { open, shot, domRows } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await shot(page, '00-initial');
  const html = await page.evaluate(() => {
    const r = document.querySelector('.ssg-body-row');
    return r ? r.outerHTML.slice(0, 3000) : 'none';
  });
  console.log(html);
  console.log(JSON.stringify((await domRows(page)).slice(0, 4), null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
