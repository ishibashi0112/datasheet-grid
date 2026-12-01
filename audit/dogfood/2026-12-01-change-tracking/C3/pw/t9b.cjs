const { open, BASE } = require('./lib.cjs');
const c = (page, rk, ck) => page.locator(`.ssg-body-row[data-row-key="${rk}"] .ssg-body-cell[data-ssg-col-key="${ck}"]`).first();
(async () => {
  const { browser, page } = await open({ dsf: 4 });
  await page.goto(BASE + '/lab', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell[data-ssg-col-key="b"]');
  await c(page, '1', 'b').click(); await page.keyboard.type('B1'); await page.keyboard.press('Enter');
  await c(page, '2', 'b').click(); await page.keyboard.type('B2'); await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowUp'); // active = 2:b
  await page.mouse.move(600, 10);
  await page.waitForTimeout(400);
  const b1 = await c(page, '1', 'b').boundingBox();
  await page.screenshot({ path: '../shots/52-active-vs-tri@4x.png', clip: { x: b1.x - 4, y: b1.y - 4, width: 70, height: 80 } });
  await browser.close();
})();
