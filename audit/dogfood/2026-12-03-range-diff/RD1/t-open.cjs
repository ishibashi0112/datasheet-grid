const { chromium } = require('playwright');
(async () => {
  const url = process.argv[2] || 'http://localhost:5671/';
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(url);
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'shots/01-open.png' });
  const info = await page.evaluate(() => {
    const decs = [...document.querySelectorAll('.ssg-range-decoration')].map((el) => ({ id: el.getAttribute('data-ssg-range-decoration'), cls: el.className, r: el.getBoundingClientRect().toJSON() }));
    const labels = [...document.querySelectorAll('.ssg-range-decoration-label')].map((el) => ({ t: el.textContent, r: el.getBoundingClientRect().toJSON() }));
    return { decs: decs.length, sample: decs.slice(0, 12), labels };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log(logs.join('\n'));
  await browser.close();
})();
