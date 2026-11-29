const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ url: 'http://127.0.0.1:5605/min.html?case=shift', viewport: { width: 1000, height: 500 } });
  const heads = () => page.evaluate(() => [...document.querySelectorAll('.ssg-header-row [data-ssg-col-key]')].map((c) => c.dataset.ssgColKey).join(' '));
  await page.evaluate(() => window.grid.current.setColumnGroupOpen('g1', false));
  await page.waitForTimeout(300);
  console.log('closed g1 (keep t):', await heads());
  await page.evaluate(() => window.hideKey('t'));
  await page.waitForTimeout(300);
  console.log('closed g1 + t hidden:', await heads());
  await page.evaluate(() => window.grid.current.setColumnGroupOpen('g1', true));
  await page.waitForTimeout(300);
  console.log('open g1 + t hidden:', await heads());
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
