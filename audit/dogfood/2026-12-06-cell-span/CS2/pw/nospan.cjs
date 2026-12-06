const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/nospan', { wait: 1500 });
  await page.screenshot({ path: 'shots/02-nospan.png' });
  const n = await page.evaluate(() => document.querySelectorAll('.ssg-body-cell--spanned').length);
  console.log('spanned cells:', n);
  // 操作して警告が増えるか
  await page.mouse.click(400, 180);
  await page.keyboard.press('ArrowRight');
  const exp = await page.evaluate(() => JSON.stringify(window.__grid.getExportData({ includeCellSpans: true }).cellSpans));
  console.log('cellSpans without feature:', exp);
  await page.waitForTimeout(500);
  console.log(logs.join('\n'));
  await browser.close();
})();
