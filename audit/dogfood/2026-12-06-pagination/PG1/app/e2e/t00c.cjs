const { open, waitLoaded, cellBox } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  await page.goto('http://localhost:5681/?page=3&size=50');
  await waitLoaded(page);
  const b = await cellBox(page, 'JO-00105', 'customer');
  await page.mouse.click(b.x, b.y);
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(300);
  console.log(await page.evaluate(() => document.querySelector('.ssg-find-bar')?.outerHTML));
  await browser.close();
})();
