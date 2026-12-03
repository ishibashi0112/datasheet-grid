const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/min-strict', { noReset: true });
  const cellL = (r, c) => page.locator(`.ssg-body-row[data-row-key="${r}"] [data-ssg-col-key="${c}"]`).first();
  const paste = async (r, c, t) => { await page.evaluate((t) => navigator.clipboard.writeText(t), t); await cellL(r, c).click(); await page.keyboard.press('Control+v'); await page.waitForTimeout(200); };
  await paste(2, 't', '930');
  await paste(2, 'at', '12/5/2026 9:30');
  await paste(2, 'd', '12/5');
  console.log('rows', JSON.stringify(await page.evaluate(() => globalThis.__r[1])));
  console.log('invalid', JSON.stringify(await page.evaluate(() => globalThis.__g.current.getInvalidCells().map((c) => [c.columnKey, c.message]))));
  const b = await cellL(2, 'at').boundingBox();
  await page.mouse.move(b.x + b.width - 5, b.y + 5);
  await page.waitForTimeout(900);
  console.log('tooltip', JSON.stringify(await page.locator('.ssg-tooltip').allInnerTexts()));
  await page.screenshot({ path: 'shots/strict.png', clip: { x: 0, y: 0, width: 600, height: 200 } });
  console.log(logs.join('\n'));
  await browser.close();
})();
