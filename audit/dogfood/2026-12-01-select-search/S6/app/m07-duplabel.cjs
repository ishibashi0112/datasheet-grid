const { open } = require('./lib.cjs');
const base = process.argv[2]; const tag = process.argv[3];
(async () => {
  const { browser, page } = await open(base + '?case=duplabel');
  const cell = (id) => page.locator(`.ssg-body-row[data-pane=center][data-row-key="${id}"] [data-ssg-col-key="b"]`).first();
  const before = await page.evaluate(() => window.__rows.map(r => r.b).join(','));
  await cell(1).click(); await cell(6).click({ modifiers: ['Shift'] });
  await page.keyboard.press('Control+c'); await page.waitForTimeout(150);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  await page.keyboard.press('Control+v'); await page.waitForTimeout(300);
  const after = await page.evaluate(() => window.__rows.map(r => r.b).join(','));
  console.log(tag, 'clipboard', JSON.stringify(clip), 'before', before, 'after', after);
  await browser.close();
})();
