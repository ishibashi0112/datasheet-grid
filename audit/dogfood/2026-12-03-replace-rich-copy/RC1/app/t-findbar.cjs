const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  await h.clickCell(page, 'SO-26-00002', 'customer');
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(400);
  const html = await page.evaluate(() => document.querySelector('.ssg-find-bar')?.outerHTML);
  console.log(html);
  console.log('active:', await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 200)));
  await h.shot(page, 'findbar-open');
  console.log(logs.join('\n'));
  await browser.close();
})();
