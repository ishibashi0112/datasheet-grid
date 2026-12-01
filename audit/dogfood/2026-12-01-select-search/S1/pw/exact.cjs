const { chromium } = require('playwright');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1200, height: 700 }, deviceScaleFactor: 1 })).newPage();
  await page.goto('http://localhost:5611/repro/index.html');
  await page.waitForSelector('.ssg-root');
  for (const [i, q] of [[0, 'A-100'], [1, 'a-100'], [2, '東京商事'], [3, 'とうきょうしょうじ']]) {
    const b = await page.locator(`.ssg-body-row[data-row-index="${i}"] [data-ssg-col-key="e"]`).first().boundingBox();
    await page.mouse.click(b.x + 20, b.y + 10);
    if (/^[\x00-\x7f]+$/.test(q)) await page.keyboard.type(q, { delay: 0 });
    else { await page.keyboard.press('F2'); await page.keyboard.insertText(q); }
    await sleep(100);
    const hl = await page.evaluate(() => { const c = document.querySelector('[role="combobox"]'); const id = c.getAttribute('aria-activedescendant'); return [...document.querySelectorAll('[role="option"]')].map((o) => (o.id === id ? '*' : '') + o.textContent); });
    await page.keyboard.press('Enter');
    await sleep(100);
    console.log(JSON.stringify(q), 'list', JSON.stringify(hl), '→ saved', await page.evaluate((i) => window.__rows[i].e, i));
  }
  await page.screenshot({ path: __dirname + '/shots/32-exact-match.png', clip: { x: 0, y: 0, width: 900, height: 300 } });
  await browser.close();
})();
