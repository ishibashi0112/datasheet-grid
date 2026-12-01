const { chromium } = require('playwright');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 1 })).newPage();
  await page.goto('http://localhost:5611/repro/index.html');
  await page.waitForSelector('.ssg-root');
  await sleep(300);
  const t = await page.evaluate(() => ['a', 'b', 'd'].map((k) => k + '=' + document.querySelector(`.ssg-body-row[data-row-index="0"] [data-ssg-col-key="${k}"]`).textContent));
  console.log('cell display', JSON.stringify(t));
  await browser.close();
})();
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 1 })).newPage();
  await page.goto('http://localhost:5611/repro/index.html');
  await page.waitForSelector('.ssg-root');
  for (const [i, k] of [[0, 'd'], [12, 'd']]) {
    const b = await page.locator(`.ssg-body-row[data-row-index="${i}"] [data-ssg-col-key="${k}"]`).first().boundingBox();
    await page.mouse.click(b.x + 20, b.y + 10);
    await page.keyboard.press('F2');
    await sleep(100);
    const v1 = await page.evaluate(() => document.querySelector('[role="combobox"]')?.value);
    await sleep(600);
    const v2 = await page.evaluate(() => ({ v: document.querySelector('[role="combobox"]')?.value, ad: document.querySelector('[role="combobox"]')?.getAttribute('aria-activedescendant') }));
    console.log('F2 on d row', i, 'input immediately', v1, 'after load', JSON.stringify(v2));
    await page.keyboard.press('Escape');
  }
  await browser.close();
})();
