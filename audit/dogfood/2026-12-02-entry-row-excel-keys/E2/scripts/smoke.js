const { open, reset, SHOTS, printLogs } = require('./lib');
(async () => {
  await reset();
  for (const [name, opts] of [['desktop', {}], ['mobile', { mobile: true }], ['warn', { path: '/warn' }]]) {
    const { browser, page, logs } = await open(opts);
    await page.waitForTimeout(800);
    await page.screenshot({ path: `${SHOTS}/smoke-${name}.png` });
    console.log('==', name);
    printLogs(logs);
    const info = await page.evaluate(() => ({
      newRow: document.querySelectorAll('[data-ssg-new-row]').length,
      rowcount: document.querySelector('[role=grid]')?.getAttribute('aria-rowcount'),
      bottom: document.querySelector('.ssg-bottom-bar, [class*=bottom-bar]')?.textContent,
    }));
    console.log(info);
    await browser.close();
  }
})();
