const { open, click, activeInfo } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('rows=2000&failRate=0');
  await click(page, 'T000005', 'memo');
  await page.keyboard.type('abc');
  await page.waitForTimeout(300);
  console.log(JSON.stringify(await activeInfo(page)), await page.evaluate(() => ({ v: document.activeElement.value, html: document.activeElement.outerHTML.slice(0, 300) })));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('after Enter', await page.evaluate(() => window.__mn3.rows()[4].memo));
  await click(page, 'T000006', 'memo');
  await page.keyboard.press('F2');
  await page.waitForTimeout(200);
  await page.keyboard.type('XYZ');
  console.log(JSON.stringify(await activeInfo(page)), await page.evaluate(() => ({ v: document.activeElement.value })));
  await browser.close();
})();
