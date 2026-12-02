const { open, reset } = require('./lib');
(async () => {
  await reset('never');
  const { browser, page, logs } = await open({ colorScheme: 'light' });
  const bg = () => page.evaluate(() => [getComputedStyle(document.querySelector('[role=row][data-row-key="exp-00002"] [data-ssg-col-key=description]')).backgroundColor, document.documentElement.className]);
  console.log('light', await bg());
  await page.click('[data-testid=theme-toggle]');
  await page.waitForTimeout(300);
  console.log('after toggle', await bg());
  await page.click('[data-testid=theme-toggle]');
  await page.waitForTimeout(300);
  console.log('toggle back', await bg());
  console.log(logs.filter((l) => l.type === 'error' || l.type === 'warning').map((l) => l.text.slice(0, 200)));
  await browser.close();
})();
