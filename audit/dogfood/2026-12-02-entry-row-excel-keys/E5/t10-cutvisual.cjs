const { open } = require('./lib.cjs');
const { cell } = require('./flowlib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '?rows=50', { dsf: 2 });
  await (await cell(page, 'L-000005', 'code')).click();
  await page.keyboard.down('Shift'); await (await cell(page, 'L-000006', 'name')).click(); await page.keyboard.up('Shift');
  await page.keyboard.press('Control+x'); await page.waitForTimeout(400);
  await (await cell(page, 'L-000009', 'qty')).click(); await page.waitForTimeout(400);
  const box = await page.locator('.ssg-scroll-container').boundingBox();
  await page.screenshot({ path: 'shots/t10-cut-dotted.png', clip: { x: box.x, y: box.y, width: 700, height: 420 } });
  console.log(await page.evaluate(() => [...document.querySelectorAll('[class*=copy]')].map((e) => e.className).slice(0, 5)));
  // 入力行で Ctrl+X
  await page.click('#btn-add'); await page.keyboard.press('Control+x'); await page.waitForTimeout(200);
  console.log('cut on empty input row: clipboard', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())), await page.evaluate(() => [...document.querySelectorAll('[class*=copy]')].map((e) => e.className).slice(0, 5)));
  console.log(logs.join('\n'));
  await browser.close();
})();
