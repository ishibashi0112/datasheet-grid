const { open } = require('./lib.cjs');
(async () => {
  for (const path of ['/nofeat', '/']) {
    const { browser, page, logs } = await open(path);
    await page.screenshot({ path: `shots/smoke${path === '/' ? '-full' : path.replace('/', '-')}.png` });
    const html = await page.locator('.ssg-body-row').first().evaluate((el) => el.outerHTML.slice(0, 1500));
    console.log(path, '\n', html);
    console.log(logs.join('\n'));
    await browser.close();
  }
})();
