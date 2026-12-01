const { open, shot, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await clickCell(page, 'IN-00003', 'equipmentId');
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(500);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map(e => e.textContent.trim()));
  console.log('menu', items);
  const filterItem = page.locator('[role=menu] [role^=menuitem]', { hasText: 'フィルター' }).first();
  if (await filterItem.count()) { await filterItem.click(); await page.waitForTimeout(800); }
  const txt = await page.evaluate(() => document.querySelector('[role=dialog]')?.textContent?.slice(0, 400));
  console.log('filter popover', txt);
  await shot(page, '21-filter');
  console.log(logs.filter(l => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
