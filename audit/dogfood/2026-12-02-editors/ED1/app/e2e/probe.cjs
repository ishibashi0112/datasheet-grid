const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await shot(page, '00-initial');
  const html = await page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row');
    return row ? row.outerHTML.slice(0, 3000) : 'no row';
  });
  console.log(html);
  console.log(logs.join('\n'));
  await browser.close();
})();
