const { chromium } = require('playwright');
const BASE = 'http://localhost:5784/';
const cell = (page, rowKey, col) => page.evaluate(([r, c]) => { const el = document.querySelector(`[role="row"][data-row-key="${r}"] [data-ssg-col-key="${c}"]`); const b = el.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }, [String(rowKey), col]);
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 900, height: 700 } });
  await context.grantPermissions(['clipboard-write'], { origin: 'http://localhost:5784' });
  await context.addInitScript(() => { Object.defineProperty(Clipboard.prototype, 'readText', { value: undefined, configurable: true }); });
  const page = await context.newPage();
  await page.goto(BASE + 'mini.html');
  await page.waitForSelector('[role="grid"]');
  let c = await cell(page, 2, 'name');
  await page.mouse.click(c.x, c.y);
  await page.evaluate(() => navigator.clipboard.writeText('貼った'));
  c = await cell(page, 8, 'name');
  await page.mouse.click(c.x, c.y, { button: 'right' });
  await page.waitForTimeout(200);
  console.log('メニューの貼り付け:', await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].find((e) => e.textContent.startsWith('貼り付け'))?.textContent));
  // メニューを開いたまま Ctrl+V
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(300);
  console.log('開いたまま Ctrl+V: menu open?', await page.evaluate(() => !!document.querySelector('[role="menu"]')), ' row2', await page.evaluate(() => window.__mini.getRows()[1].name), ' row8', await page.evaluate(() => window.__mini.getRows()[7].name));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(300);
  console.log('閉じてから Ctrl+V: row2', await page.evaluate(() => window.__mini.getRows()[1].name), ' row8', await page.evaluate(() => window.__mini.getRows()[7].name));
  await browser.close();
})();
