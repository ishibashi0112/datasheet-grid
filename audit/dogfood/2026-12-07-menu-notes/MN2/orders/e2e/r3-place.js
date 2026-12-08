// Shift+F10 on row 8 with a long (16 items) custom menu: does the menu cover the active cell?
const { chromium } = require('playwright');
const L = require('./lib');
(async () => {
  const b = await chromium.launch();
  const page = await (await b.newContext({ viewport: { width: 800, height: 700 } })).newPage();
  await page.goto(L.BASE + '/repro2'); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(300);
  for (const rk of ['r3', 'r8', 'r12']) {
    const c = await L.clickCell(page, rk, 'memo');
    await page.keyboard.press('Shift+F10');
    await page.waitForTimeout(300);
    const m = await page.locator('[role="menu"]').boundingBox();
    const covers = m && m.x < c.x + c.width && m.x + m.width > c.x && m.y < c.y + c.height && m.y + m.height > c.y;
    console.log(`${process.env.LABEL} ${rk}: cell y=${Math.round(c.y)}..${Math.round(c.y + c.height)} menu y=${Math.round(m.y)}..${Math.round(m.y + m.height)} x=${Math.round(m.x)} covers cell: ${covers}`);
    await page.screenshot({ path: `${L.SHOTS}/r3-${process.env.LABEL}-${rk}.png` });
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  }
  await b.close();
})();
