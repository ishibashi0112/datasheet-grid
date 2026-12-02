const { open, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open({ dsf: 2 });
  const k = page.keyboard;
  await page.locator('.ssg-body-row[aria-rowindex="3"] .ssg-body-cell').nth(2).click();
  await k.press('Shift+Space');
  await k.press('Control+x');
  await page.waitForTimeout(200);
  await page.screenshot({ path: SHOTS + '12a-cut-row.png', clip: { x: 50, y: 200, width: 1000, height: 120 } });
  await k.press('ArrowDown'); await k.press('ArrowDown'); await k.press('ArrowDown');
  await page.waitForTimeout(300);
  await page.screenshot({ path: SHOTS + '12b-cut-row-moved.png', clip: { x: 50, y: 200, width: 1000, height: 200 } });
  const info = await page.evaluate(() => [...document.querySelectorAll('[class*=copy], [class*=cut]')].map((e) => e.className + ' ' + (e.getAttribute('style') || '').slice(0, 120)));
  console.log(info);
  await browser.close();
})();
