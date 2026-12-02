const { open } = require('./lib.cjs');
(async () => {
  for (const q of ['', '?sep=%20%2F%20']) {
    const { browser, page, logs } = await open('/min-sep' + q, { noReset: true });
    const c = page.locator('.ssg-body-row[data-row-key="1"] [data-ssg-col-key="tags"]').first();
    await c.click();
    await page.keyboard.press('Enter');
    await page.keyboard.press('End');
    await page.keyboard.press('Space');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    const b = await c.boundingBox();
    await page.mouse.move(b.x + 4, b.y + 4);
    await page.waitForTimeout(900);
    const tip = await page.locator('.ssg-tooltip').allInnerTexts();
    await page.keyboard.press('Escape');
    await c.click();
    await page.keyboard.press('Control+c');
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    console.log(q || '(localeTextEn)', 'tooltip:', JSON.stringify(tip), 'copy:', JSON.stringify(clip));
    // datetime paste of US Excel format
    await page.evaluate(() => navigator.clipboard.writeText('12/5/2026 9:30'));
    const d = page.locator('.ssg-body-row[data-row-key="2"] [data-ssg-col-key="at"]').first();
    await d.click();
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(200);
    console.log('  paste "12/5/2026 9:30" into datetime ->', JSON.stringify(await page.evaluate(() => globalThis.__r[1].at)));
    if (logs.length) console.log(logs.join('\n'));
    await browser.close();
  }
})();
