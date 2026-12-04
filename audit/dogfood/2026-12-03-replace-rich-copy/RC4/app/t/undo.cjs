// 元に戻すの単位: 置換 2 回 + すべて置換 → Ctrl+Z を 1 回ずつ
const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open({ query: '/?fail=0' });
  await page.locator('main .ssg-body-cell').nth(1).click();
  await page.keyboard.press('Control+h');
  await page.keyboard.type('問合せ');
  await page.waitForTimeout(400);
  const rep = page.locator('main .ssg-find-bar-input').nth(1);
  await rep.fill('問い合わせ');
  await rep.press('Enter'); await page.waitForTimeout(200);
  await rep.press('Enter'); await page.waitForTimeout(200);
  await page.locator('main .ssg-find-bar-text-btn', { hasText: 'すべて置換' }).click();
  await page.waitForTimeout(500);
  const st = () => page.evaluate(() => ({ remain: window.__app.rows().filter((r) => r.description.includes('問合せ')).length, unsaved: window.__app.main().getChanges().cellCount, marks: document.querySelectorAll('main .ssg-body-cell--unsaved').length, count: document.querySelector('main .ssg-find-bar-count')?.textContent }));
  console.log('置換 2 回 + すべて置換:', await st());
  await page.locator('main .ssg-body-cell').nth(1).click();
  for (let i = 1; i <= 4; i++) { await page.keyboard.press('Control+z'); await page.waitForTimeout(250); console.log(`Ctrl+Z ×${i}:`, await st()); }
  for (let i = 1; i <= 3; i++) { await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(250); console.log(`やり直し ×${i}:`, await st()); }
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
