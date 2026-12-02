const { open } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/');
  for (const key of ['date', 'time', 'category', 'tags', 'attendees', 'amount', 'memo', 'approvedAt']) {
    await page.evaluate((k) => window.__grid.revealRow(1, { columnKey: k }), key);
    await page.waitForTimeout(400);
    const h = page.locator(`.ssg-header-cell[data-ssg-col-key="${key}"]`);
    await h.hover();
    await page.waitForTimeout(150);
    await h.locator('button').first().click({ force: true });
    await page.waitForTimeout(300);
    const items = await page.getByRole('menuitem').allInnerTexts();
    console.log(key, JSON.stringify(items.slice(0, 4)));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  }
  await browser.close();
})();
