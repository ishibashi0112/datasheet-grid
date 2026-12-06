const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto('http://localhost:5684/');
  await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(500);
  const row = (id) => page.evaluate((id) => window.__pg4.rows().find((r) => r.id === id), id);
  await page.evaluate(() => window.__pg4.main.current.setPage(10));
  await page.waitForTimeout(300);
  await page.locator('.app > .grid-wrap [role="gridcell"]', { hasText: 'E0203' }).first().click();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.type('abc');
  console.log('editing?', await page.evaluate(() => `${document.activeElement?.className} val=${document.activeElement?.value}`));
  await page.keyboard.type('打ちかけ');
  console.log('editing?', await page.evaluate(() => `${document.activeElement?.className} val=${document.activeElement?.value}`));
  await page.locator('.finder input').click();
  await page.waitForTimeout(300);
  console.log('E0203 memo =', (await row('E0203')).memo);
  // 打ち始めが非 ASCII(insertText)の場合
  await page.locator('.app > .grid-wrap [role="gridcell"]', { hasText: 'E0204' }).first().click();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.type('打');
  console.log('non-ascii start editing?', await page.evaluate(() => `${document.activeElement?.className} val=${document.activeElement?.value}`));
  await browser.close();
})();
