const { open } = require('./lib');
(async () => {
  for (const cs of ['dark', 'light']) {
    const { browser, page, logs } = await open({ colorScheme: cs });
    await page.waitForTimeout(500);
    for (const l of logs.filter((l) => /hydrat|did not match|didn't match/i.test(l.text))) console.log(cs, l.type, l.text.slice(0, 3000));
    console.log(cs, 'count', logs.length);
    await browser.close();
  }
})();
