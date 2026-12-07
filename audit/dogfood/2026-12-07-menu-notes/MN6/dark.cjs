const { chromium } = require('playwright');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 700 }, deviceScaleFactor: 2, colorScheme: 'dark' });
  await page.goto('http://127.0.0.1:5786/?app=standard&motion=off&theme=dark', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  const xy = async (r, c) => { const b = await page.locator(`.grid-area [data-row-key="${r}"] [data-ssg-col-key="${c}"]`).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  let [x, y] = await xy(5, 'amount');
  await page.mouse.click(x, y, { button: 'right' }); await sleep(300);
  await page.screenshot({ path: 'rec/crops/dark-menu.png', clip: { x: 300, y: 150, width: 500, height: 520 } });
  const b = await page.locator('[role=menu] [role=menuitem]', { hasText: 'メモを編集' }).first().boundingBox();
  await page.mouse.click(b.x + 10, b.y + 10); await sleep(400);
  await page.screenshot({ path: 'rec/crops/dark-note.png', clip: { x: 300, y: 150, width: 600, height: 400 } });
  await browser.close();
})();
