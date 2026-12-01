const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  await page.goto('http://127.0.0.1:5614/min-display.html');
  await page.waitForSelector('[role=grid]');
  for (const k of ['plain', 'search', 'load', 'loadvf', 'loadvf2']) {
    const c = page.locator(`[data-row-key="1"] [data-ssg-col-key="${k}"]`).first();
    const text = await c.innerText();
    const b = await c.boundingBox();
    await page.mouse.click(b.x + 20, b.y + b.height / 2);
    await page.keyboard.press('F2');
    await page.waitForTimeout(400);
    const v = await page.evaluate(() => document.activeElement.value ?? document.activeElement.textContent);
    await page.keyboard.press('Escape');
    console.log(k, '| cell:', text, '| F2 で開いた文字:', v);
  }
  await browser.close();
})();
