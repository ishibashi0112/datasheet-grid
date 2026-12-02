const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/pinned');
  await page.screenshot({ path: 'shots/pinned.png' });
  console.log(await page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-row[data-row-key="1"]')].map((r) => r.getAttribute('data-pane') + ':' + [...r.querySelectorAll('[data-ssg-col-key]')].map((c) => c.getAttribute('data-ssg-col-key')).join(',')))]));
  console.log(logs.join('\n'));
  await browser.close();
})();
