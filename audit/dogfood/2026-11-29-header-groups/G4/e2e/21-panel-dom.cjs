const { open, BASE } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  await page.goto(BASE + '/employees/variants?v=noreorder');
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(1000);
  await page.evaluate(() => window.__grid.openFilterManager?.());
  const h = await page.locator('.ssg-header-row [data-ssg-col-key="name"]').boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height - 8);
  const mb = await page.locator('.ssg-header-row [data-ssg-col-key="name"] .ssg-icon-btn').boundingBox();
  await page.mouse.click(mb.x + mb.width / 2, mb.y + mb.height / 2);
  await page.getByRole('menuitem', { name: '列の表示' }).click();
  await page.waitForTimeout(800);
  const html = await page.evaluate(() => { const g = document.querySelector('[role=dialog] [role=group][aria-label="基本情報"]'); return g ? g.outerHTML.slice(0, 1500) : 'none'; });
  console.log(html);
  await browser.close();
})();
