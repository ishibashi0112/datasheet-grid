const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ url: 'http://127.0.0.1:5605/min.html?case=wrapper', viewport: { width: 800, height: 400 } });
  console.log('closed groups:', await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell--closed')].map((c) => c.dataset.ssgColGroup)));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
