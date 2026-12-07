const L = require('./lib');
(async () => {
  const { browser, page } = await L.launch({ viewport: { width: 390, height: 844 }, touch: true, mobile: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' });
  await L.gotoGrid(page, '/orders?fail=0');
  await page.evaluate(() => window.__mn2.handle().selectCell(2, 1));
  await page.evaluate(() => window.__mn2.handle().openCellNote());
  await page.waitForSelector('[role="dialog"]');
  console.log('coarse', await page.evaluate(() => matchMedia('(pointer: coarse)').matches), 'textarea font-size', await page.evaluate(() => getComputedStyle(document.querySelector('.ssg-note-editor-input')).fontSize),
    'save btn h', await page.evaluate(() => document.querySelector('.ssg-note-editor button').getBoundingClientRect().height),
    'hint', await page.evaluate(() => document.querySelector('.ssg-note-editor-hint').textContent));
  await browser.close();
})();
