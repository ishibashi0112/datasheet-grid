const { open, cell, row, editorInfo } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/nosearch');
  await (await cell(page, 9, 'attendees')).click();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log(JSON.stringify(await editorInfo(page)));
  await page.keyboard.type('sato');
  await page.waitForTimeout(300);
  const opts = await page.locator('[role="option"]').allInnerTexts();
  console.log('options visible:', opts.length, opts.slice(0, 5));
  await page.screenshot({ path: 'shots/nosearch-attendees.png' });
  await page.keyboard.press('Escape');
  console.log(logs.join('\n'));
  await browser.close();
})();
