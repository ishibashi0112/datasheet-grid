const { open, cell, row } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  for (const [id, col, text] of [[1, 'time', 'xx'], [2, 'approvedAt', 'zz'], [3, 'date', '2/30']]) {
    await (await cell(page, id, col)).click();
    const b = (await row(page, id))[col];
    await page.keyboard.type(text);
    await page.locator('h1').click();
    await page.waitForTimeout(250);
    console.log(col, JSON.stringify(text), 'unreadable + blur outside:', JSON.stringify(b), '->', JSON.stringify((await row(page, id))[col]), 'editor open?', await page.evaluate(() => !!document.querySelector('.ssg-cell-editor-input')));
  }
  await browser.close();
})();
