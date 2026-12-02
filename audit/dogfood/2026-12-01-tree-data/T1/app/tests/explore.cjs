const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`));
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto('http://localhost:5631/');
  await page.waitForSelector('.ssg-body-row', { timeout: 15000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: '../../shots/01-initial.png' });
  const html = await page.evaluate(() => {
    const row = document.querySelectorAll('.ssg-body-row')[2];
    return row ? row.outerHTML : 'none';
  });
  console.log(html.slice(0, 4000));
  const roles = await page.evaluate(() => [...document.querySelectorAll('[role]')].slice(0, 30).map((e) => `${e.tagName}.${e.className.toString().slice(0, 60)} role=${e.getAttribute('role')}`));
  console.log(roles.join('\n'));
  console.log(logs.join('\n'));
  await browser.close();
})();
