const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open('http://localhost:5663/');
  await L.openReplace(page, '(株)', '株式会社');
  await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click();
  const s = await page.evaluate(() => [...document.querySelectorAll('.ssg-find-bar-text-btn')].map((b) => `${b.textContent} aria-disabled=${b.getAttribute('aria-disabled')} disabled=${b.disabled}`).join(' | ') + ' | msg=' + document.querySelector('.ssg-find-bar-message')?.textContent);
  console.log('during:', s);
  // 置換中にもう一度押す
  await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click({ force: true });
  await page.waitForTimeout(2500);
  console.log('after:', await page.locator('.ssg-find-bar-message').textContent(), await page.evaluate(() => window.__rc3.rows().filter((r) => r.maker.includes('株式会社株式会社')).length));
  await browser.close();
})();
