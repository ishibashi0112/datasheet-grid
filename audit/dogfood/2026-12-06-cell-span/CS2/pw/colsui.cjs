const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const r6 = () => page.evaluate(() => [...document.querySelectorAll('[data-row-key="p006"] [data-ssg-col-key]')].map((e) => `${e.getAttribute('data-ssg-col-key')}${e.getAttribute('aria-colspan') ? 'x' + e.getAttribute('aria-colspan') : ''}(${e.closest('[data-pane]').getAttribute('data-pane')[0]})`).join(' '));
  // Sat のセルを選んで列メニュー → Pin column → Right
  await page.mouse.click(850, 216);
  await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(300);
  await page.locator('[role="menuitem"]').filter({ hasText: 'Pin column' }).click(); await page.waitForTimeout(300);
  const sub = await page.evaluate(() => [...document.querySelectorAll('[role="menuitemradio"],[role="menuitem"]')].map((e) => e.textContent.trim()));
  console.log('submenu', JSON.stringify(sub));
  await page.locator('[role="menuitemradio"],[role="menuitem"]').filter({ hasText: /Pin right/ }).first().click(); await page.waitForTimeout(400);
  console.log('Sat pinned right: p006', await r6());
  await page.screenshot({ path: 'shots/14-pin-sat-right.png' });
  // ツールパネルで Fri を隠す
  await page.mouse.click(210, 180);
  await page.keyboard.press('Alt+ArrowDown'); await page.waitForTimeout(300);
  await page.locator('[role="menuitem"]').filter({ hasText: 'Choose columns' }).click(); await page.waitForTimeout(800);
  const labels = await page.evaluate(() => [...document.querySelectorAll('[role="dialog"] label, [role="dialog"] [role="checkbox"]')].map((e) => e.textContent.trim()).slice(0, 15));
  console.log('panel items', JSON.stringify(labels));
  const fri = page.locator('[role="dialog"] label').filter({ hasText: /^Fri/ }).first();
  if (await fri.count()) { await fri.click(); await page.waitForTimeout(400); }
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  console.log('Fri hidden: p006', await r6());
  console.log(logs.filter((l) => !l.includes('React DevTools') && !l.includes('HMR') && !l.includes('Fast Refresh')).join('\n'));
  await browser.close();
})();
