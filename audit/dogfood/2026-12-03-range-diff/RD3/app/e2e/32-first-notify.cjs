const { open, sleep } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open({ query: '?initial=imported&deco=none&rows=20000' });
  await sleep(3000);
  console.log('bar', await page.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.textContent), '| app summary (onChangesChange):', await page.textContent('[data-testid=summary]'));
  await browser.close();
})();
