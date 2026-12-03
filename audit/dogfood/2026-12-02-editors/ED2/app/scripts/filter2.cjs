const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  const log = (...a) => console.log(...a);
  for (const key of ['approvedAt', 'time', 'attendees']) {
    await page.evaluate((k) => window.__grid.revealRow(1, { columnKey: k }), key);
    await page.waitForTimeout(400);
    const h = page.locator(`.ssg-header-cell[data-ssg-col-key="${key}"]`);
    await h.hover();
    await page.waitForTimeout(200);
    await h.locator('button').first().click({ force: true });
    await page.waitForTimeout(300);
    const items = await page.getByRole('menuitem').allInnerTexts();
    const f = page.getByRole('menuitem', { name: /^Filter/ });
    if (!(await f.count())) { log(key, 'menu items', JSON.stringify(items)); await page.keyboard.press('Escape'); continue; }
    await f.first().click();
    await page.waitForTimeout(700);
    const t = await page.locator('[role="dialog"]').last().innerText();
    log(key, 'filter:', t.slice(0, 400).replace(/\n/g, ' | '));
    await page.screenshot({ path: `shots/filter-${key}.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
