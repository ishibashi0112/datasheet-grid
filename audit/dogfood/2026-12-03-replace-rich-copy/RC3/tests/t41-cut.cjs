const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('http://localhost:5663/?rows=2000');
  await page.locator('[data-row-key="1"] [data-ssg-col-key="spec"]').first().click();
  await page.evaluate(() => window.__rc3.handle().selectRange({ start: { row: 0, col: 4 }, end: { row: 1, col: 5 } }));
  await page.keyboard.press('Control+x'); await page.waitForTimeout(300);
  const clip = await L.readClipboard(page);
  console.log('cut types', Object.keys(clip), 'tsv', JSON.stringify(clip['text/plain']), 'html has th', /<th/.test(clip['text/html'] ?? ''));
  await page.locator('[data-row-key="21"] [data-ssg-col-key="spec"]').first().click();
  await page.keyboard.press('Control+v'); await page.waitForTimeout(400);
  console.log(await page.evaluate(() => [0, 1, 20, 21].map((i) => { const r = window.__rc3.rows()[i]; return `${r.id}:${r.spec}/${r.color}`; }).join(' ')));
  await browser.close();
})();
