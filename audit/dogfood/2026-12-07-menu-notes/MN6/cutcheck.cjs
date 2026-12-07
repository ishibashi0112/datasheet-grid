// メニューの「切り取り」とキーの Ctrl+X で、点線の範囲(.ssg-copy-range-overlay)が出るか比べる。
const { chromium } = require('playwright');
const base = process.argv[2] || 'http://127.0.0.1:5786/';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 800 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(base).origin });
  const page = await context.newPage();
  await page.goto(base + '?app=standard', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  const xy = async (r, c) => { const b = await page.locator(`.grid-area [data-row-key="${r}"] [data-ssg-col-key="${c}"]`).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const overlay = () => page.evaluate(() => [...document.querySelectorAll('.ssg-copy-range-overlay')].map((o) => { const r = o.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), o.className]; }));
  // キー
  let [x, y] = await xy(3, 'dept'); await page.mouse.click(x, y); await page.keyboard.press('Control+x'); await sleep(300);
  [x, y] = await xy(8, 'dept'); await page.mouse.click(x, y); await sleep(300);
  console.log('key cut overlay', JSON.stringify(await overlay()));
  await page.screenshot({ path: 'rec/crops/cut-key.png', clip: { x: 180, y: 120, width: 500, height: 320 } });
  await page.keyboard.press('Escape'); await sleep(200);
  // メニュー
  [x, y] = await xy(4, 'dept'); await page.mouse.click(x, y, { button: 'right' }); await sleep(200);
  const b = await page.locator('[role="menu"] [role="menuitem"]', { hasText: '切り取り' }).first().boundingBox();
  await page.mouse.click(b.x + 10, b.y + 10); await sleep(300);
  [x, y] = await xy(9, 'dept'); await page.mouse.click(x, y); await sleep(300);
  console.log('menu cut overlay', JSON.stringify(await overlay()));
  await page.screenshot({ path: 'rec/crops/cut-menu.png', clip: { x: 180, y: 120, width: 500, height: 320 } });
  // メニューのコピーも
  await page.keyboard.press('Escape'); await sleep(200);
  [x, y] = await xy(5, 'dept'); await page.mouse.click(x, y, { button: 'right' }); await sleep(200);
  const c = await page.locator('[role="menu"] [role="menuitem"]', { hasText: 'コピー' }).first().boundingBox();
  await page.mouse.click(c.x + 10, c.y + 10); await sleep(300);
  console.log('menu copy overlay', JSON.stringify(await overlay()));
  await browser.close();
})();
