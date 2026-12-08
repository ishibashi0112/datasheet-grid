const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 820 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5783' });
  const page = await context.newPage();
  await page.addInitScript(() => { Object.defineProperty(Clipboard.prototype, 'readText', { value: undefined, configurable: true }); });
  await page.goto('http://localhost:5783/app/dist/index.html?rows=2000&failRate=0');
  await page.waitForSelector('[role=row][data-row-key] [role=gridcell]');
  await page.waitForTimeout(800);
  const b = await page.evaluate(() => document.querySelector('[role=row][data-row-key="T000003"] [data-ssg-col-key="memo"]').getBoundingClientRect().toJSON());
  await page.mouse.click(b.x + 20, b.y + 10);
  await page.mouse.click(b.x + 20, b.y + 10, { button: 'right' });
  await page.waitForTimeout(300);
  console.log(await page.evaluate(() => [...document.querySelectorAll('[role=menuitem]')].find((x) => x.textContent.startsWith('貼り付け')).outerHTML));
  console.log(await page.locator('[role=menu]').ariaSnapshot());
  // ↓ で移ると飛ばされるか
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown');
  console.log('3rd ArrowDown focus:', await page.evaluate(() => document.activeElement.textContent));
  await browser.close();
})();
