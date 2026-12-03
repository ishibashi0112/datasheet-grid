const L = require('./lib.cjs');
(async () => {
  const url = 'http://localhost:5663/?rows=2000';
  const { browser, page, logs } = await L.open(url);
  await L.openReplace(page, 'P-0000', 'X-0000');
  console.log('count', await page.locator('.ssg-find-bar-count').textContent());
  console.log(await L.clickReplaceAll(page));
  console.log((await L.diffRows(page)).n);
  // 置換(1 件ずつ)でも
  await page.locator('.ssg-find-bar button', { hasText: /^置換$/ }).click();
  await page.waitForTimeout(300);
  console.log('replace next msg', await page.locator('.ssg-find-bar-message').textContent(), await page.locator('.ssg-find-bar-count').textContent());
  await L.shot(page, '12b-readonly-skip');
  await browser.close();
})();
