const { chromium } = require('playwright');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 700 }, deviceScaleFactor: 1 })).newPage();
  await page.goto('http://localhost:5611/repro/index.html');
  await page.waitForSelector('.ssg-root');
  const b = await page.locator(`.ssg-body-row[data-row-index="5"] [data-ssg-col-key="e"]`).first().boundingBox();
  await page.mouse.click(b.x + 20, b.y + 10);
  await page.keyboard.press('F2');
  await page.keyboard.insertText('ｂｒｇーｓー６２０');
  await sleep(100);
  console.log(JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role="option"]')].map((o) => o.textContent))), JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role=status]')].map((o) => o.textContent))));
  await browser.close();
})();
