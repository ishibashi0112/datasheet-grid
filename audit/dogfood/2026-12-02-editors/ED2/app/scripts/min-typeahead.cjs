// 最小再現(/min-sep = 全部入りの SpreadsheetGrid、候補 Alpha / Beta / Gamma)
const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/min-sep', { noReset: true });
  const c = page.locator('.ssg-body-row[data-row-key="2"] [data-ssg-col-key="tags"]').first();
  await c.click();
  for (const k of ['a', 'Space', 'b', 'Space']) { await page.keyboard.press(k); await page.waitForTimeout(120); }
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  console.log('a Space b Space Tab (120ms) ->', JSON.stringify(await page.evaluate(() => globalThis.__r[1].tags)), '(expected ["a","b"])');
  await c.click();
  await page.keyboard.press('Delete');
  for (const k of ['a', 'Space']) { await page.keyboard.press(k); await page.waitForTimeout(120); }
  await page.waitForTimeout(700);
  for (const k of ['b', 'Space']) { await page.keyboard.press(k); await page.waitForTimeout(120); }
  await page.keyboard.press('Tab');
  await page.waitForTimeout(200);
  console.log('same with 700ms pause ->', JSON.stringify(await page.evaluate(() => globalThis.__r[1].tags)));
  console.log(logs.join('\n'));
  await browser.close();
})();
