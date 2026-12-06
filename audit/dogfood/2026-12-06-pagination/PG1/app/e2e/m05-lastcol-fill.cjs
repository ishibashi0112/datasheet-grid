// 最後の列のフィルハンドル(ドラッグとダブルクリック)
const { chromium } = require('playwright');
const url = process.argv[2];
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.goto(url);
  await page.waitForSelector('[data-row-key="R001"]');
  const c = await page.locator('[data-row-key="R003"] [data-ssg-col-key="memo"]').boundingBox();
  await page.mouse.click(c.x + 20, c.y + 10); await page.keyboard.type('X'); await page.keyboard.press('Enter');
  await page.mouse.click(c.x + 20, c.y + 10);
  await page.waitForTimeout(200);
  const fh = await page.evaluate(() => { const e = document.querySelector('.ssg-fill-handle'); const r = e.getBoundingClientRect(); const sc = document.querySelector('.ssg-scroll-container').getBoundingClientRect(); const cell = document.querySelector('[data-row-key="R003"] [data-ssg-col-key="memo"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, handle: [r.x, r.y, r.width, r.height], cellRight: cell.right, scrollRight: sc.right, clientW: document.querySelector('.ssg-scroll-container').clientWidth, hit: document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.className, hitLeft: document.elementFromPoint(r.x + 1, r.y + r.height / 2)?.className }; });
  console.log(JSON.stringify(fh));
  await page.mouse.move(fh.x - 2, fh.y); await page.mouse.down(); await page.mouse.move(fh.x - 2, fh.y + 150, { steps: 8 }); await page.mouse.up();
  await page.waitForTimeout(300);
  console.log('drag from handle (x-2):', await page.evaluate(() => window.getRows().slice(0, 10).map((r) => r.memo ?? '').join(',')));
  await page.screenshot({ path: __dirname + '/../../shots/m05-lastcol.png', clip: { x: 300, y: 60, width: 300, height: 260 } });
  await browser.close();
})();
