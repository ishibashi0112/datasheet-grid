const { chromium } = require('playwright');
const mode = process.argv[2] ?? 'sort';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  const logs = []; page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`)); page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(`http://localhost:5663/min-next.html?mode=${mode}`);
  await page.waitForSelector('.ssg-root'); await page.waitForTimeout(500);
  const view = () => page.evaluate(() => [...document.querySelectorAll('[data-row-index]')].filter((r) => r.querySelector('[data-ssg-col-key=maker]')).sort((a, b) => a.dataset.rowIndex - b.dataset.rowIndex).map((r) => r.querySelector('[data-ssg-col-key=maker]').textContent + (r.querySelector('.ssg-find-mark--current') ? '*' : '')).join(' | '));
  await page.locator('[data-ssg-col-key=maker][role=gridcell]').first().click();
  await page.keyboard.press('Control+h');
  await page.keyboard.type('(株)'); await page.waitForTimeout(300);
  await page.locator('input[aria-label="置換後の文字"]').click();
  await page.keyboard.type('株式会社');
  console.log('start  ', await page.locator('.ssg-find-bar-count').textContent(), '|', await view());
  for (let i = 1; i <= 3; i++) {
    await page.keyboard.press('Enter'); await page.waitForTimeout(250);
    console.log(`置換 #${i}`, await page.locator('.ssg-find-bar-count').textContent(), '|', await view());
  }
  console.log('rows:', JSON.stringify(await page.evaluate(() => window.__rows().map((r) => r.maker))));
  await page.screenshot({ path: `${__dirname}/../shots/20-min-next-${mode}.png` });
  console.log(logs.join('\n'));
  await browser.close();
})();
