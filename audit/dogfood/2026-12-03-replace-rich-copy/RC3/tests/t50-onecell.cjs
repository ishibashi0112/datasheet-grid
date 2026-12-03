const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open('http://localhost:5663/?rows=2000');
  await page.locator('[data-row-key="3"] [data-ssg-col-key="maker"]').first().click();
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300);
  const c = await L.readClipboard(page);
  console.log('1 cell:', JSON.stringify(c['text/plain']), (c['text/html'] ?? '').slice(0, 200));
  // 点線が出ている間に Esc → 貼る(見出しの行も値として入るはず)
  await page.evaluate(() => window.__rc3.handle().selectRange({ start: { row: 0, col: 1 }, end: { row: 1, col: 2 } }));
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.locator('[data-row-key="31"] [data-ssg-col-key="name"]').first().click();
  await page.keyboard.press('Control+v'); await page.waitForTimeout(300);
  console.log('after Esc paste rows 31..33:', await page.evaluate(() => [30, 31, 32].map((i) => `${window.__rc3.rows()[i].name}/${window.__rc3.rows()[i].category}`).join(' | ')));
  await browser.close();
})();
