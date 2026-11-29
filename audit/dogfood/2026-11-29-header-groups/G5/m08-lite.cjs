const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ url: 'http://127.0.0.1:5605/min.html?case=lite', viewport: { width: 800, height: 500 } });
  await page.waitForTimeout(500);
  console.log('refs', await page.evaluate(() => JSON.stringify(window.liteRefs)));
  console.log('with feature: group cells', await page.evaluate(() => [...document.querySelectorAll('#lite-with .ssg-col-group-cell')].map((c) => `${c.dataset.ssgColGroup}${c.classList.contains('ssg-col-group-cell--closed') ? '(closed)' : ''}`).join(',')));
  console.log('without feature: group cells', await page.evaluate(() => document.querySelectorAll('#lite-without .ssg-col-group-cell').length));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
