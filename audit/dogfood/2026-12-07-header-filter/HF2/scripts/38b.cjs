const { open } = require('./lib.cjs');
(async () => { const { browser, page } = await open('/orders'); console.log(await page.evaluate(() => Object.keys(window.__hf2.grid).filter((k) => /scroll|reveal|focus/i.test(k)).join(', '))); await browser.close(); })();
