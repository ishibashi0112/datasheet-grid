const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs, shot } = await open();
  await page.click('[data-testid="dark"]');
  await page.waitForTimeout(400);
  await shot('14-dark');
  // collapse quarters and hover a group
  await page.click('[data-testid="collapse-quarters"]');
  await page.waitForTimeout(300);
  const q2 = await page.locator('.ssg-col-group-cell[data-ssg-col-group="h1"]').boundingBox();
  await page.mouse.click(q2.x + 150, q2.y + 10);
  await page.waitForTimeout(300);
  await shot('14-dark-collapsed-selected');
  const colors = await page.evaluate(() => [...document.querySelectorAll('.ssg-col-group-cell, .ssg-header-row [role="columnheader"]')].slice(0, 12).map((e) => `${e.dataset.ssgColGroup || e.textContent.trim().slice(0, 10)} bg=${getComputedStyle(e).backgroundColor} color=${getComputedStyle(e).color} border=${getComputedStyle(e).borderRightColor}/${getComputedStyle(e).borderBottomColor}`));
  console.log(colors.join('\n'));
  // tool panel in dark
  const owner = page.locator('.ssg-header-row [role="columnheader"]', { hasText: 'Owner' });
  const ob = await owner.boundingBox();
  await page.mouse.move(ob.x + ob.width / 2, ob.y + ob.height / 2); await page.waitForTimeout(150);
  await owner.locator('button').last().click(); await page.waitForTimeout(300);
  await page.locator('.ssg-menu-panel').getByText('Choose columns').click(); await page.waitForTimeout(500);
  await shot('14-dark-toolpanel');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
