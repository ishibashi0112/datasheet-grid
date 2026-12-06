const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const info = () => page.evaluate(() => ({ week: document.querySelector('[data-testid=week]').textContent, spans: document.querySelectorAll('.ssg-body-cell--spanned').length, first: window.__grid?.getRowKey(0) }));
  console.log(JSON.stringify(await info()));
  await page.mouse.click(100, 300);
  await page.click('text=Next →'); await page.waitForTimeout(1500);
  console.log('next', JSON.stringify(await info()));
  await page.mouse.click(100, 300); await page.keyboard.type('Sales Next'); await page.keyboard.press('Enter'); await page.waitForTimeout(1600);
  console.log('saves', JSON.stringify(await page.evaluate(() => window.__saves.map((s) => s.ok + ':' + s.rows.length))));
  await page.goBack(); await page.waitForTimeout(1500);
  console.log('back', JSON.stringify(await info()));
  await page.goForward(); await page.waitForTimeout(1500);
  console.log('forward', JSON.stringify(await info()), await page.evaluate(() => document.querySelector('[data-row-key="p001"] [data-ssg-col-key="team"]')?.textContent));
  console.log(logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR') && !l.includes('Fast Refresh')).join('\n'));
  await browser.close();
})();
