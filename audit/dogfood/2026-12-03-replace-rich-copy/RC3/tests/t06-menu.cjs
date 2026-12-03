const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('http://localhost:5663/?rows=2000');
  await page.locator('[role=columnheader][data-ssg-col-key="maker"]').hover();
  await page.locator('[aria-label="メーカー の列メニュー"]').click();
  await page.waitForTimeout(500);
  await shot(page, '06-menu');
  const items = await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem], [role=dialog]')].map((e) => `${e.getAttribute('role')}: ${e.textContent.trim().slice(0, 60)}`));
  console.log(items.join('\n'));
  await browser.close();
})();
