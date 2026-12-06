const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.goto('http://localhost:5681/min.html?nullmemo=1');
  await page.waitForSelector('[data-row-key="R001"]');
  // 値を 1 つ入れてクリックで選ぶ
  const c = await page.locator('[data-row-key="R003"] [data-ssg-col-key="memo"]').boundingBox();
  await page.mouse.click(c.x + 20, c.y + 10);
  await page.keyboard.type('X'); await page.keyboard.press('Enter');
  await page.mouse.click(c.x + 20, c.y + 10);
  await page.waitForTimeout(200);
  const fh = await page.evaluate(() => { const e = document.querySelector('.ssg-fill-handle'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, cls: e.className, html: e.outerHTML.slice(0, 200) }; });
  console.log(JSON.stringify(fh));
  const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.className, [fh.x, fh.y]);
  console.log('hit', hit);
  await page.mouse.move(fh.x, fh.y);
  await page.waitForTimeout(100);
  await page.mouse.dblclick(fh.x, fh.y);
  await page.waitForTimeout(500);
  await page.screenshot({ path: __dirname + '/../../shots/m04b.png' });
  console.log('filled', await page.evaluate(() => window.getRows().filter((r) => r.memo === 'X').length));
  await browser.close();
})();
