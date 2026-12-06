const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const info = await page.evaluate(() => {
    const hs = [...document.querySelectorAll('[role=columnheader]')].map((el) => [...el.attributes].map((a) => a.name + '=' + a.value).join(' ').slice(0, 200));
    return hs;
  });
  console.log(info.join('\n'));
  await browser.close();
})();
