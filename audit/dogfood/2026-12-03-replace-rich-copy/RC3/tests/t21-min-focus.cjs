const { chromium } = require('playwright');
const how = process.argv[2] ?? 'all';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto('http://localhost:5663/min-next.html?mode=none');
  await page.waitForSelector('.ssg-root'); await page.waitForTimeout(400);
  const ae = () => page.evaluate(() => { const a = document.activeElement; return `${a.tagName}${a.className ? '.' + a.className : ''}`; });
  await page.locator('[data-ssg-col-key=maker][role=gridcell]').first().click();
  await page.keyboard.press('Control+h');
  await page.keyboard.type('(株)'); await page.waitForTimeout(300);
  await page.locator('input[aria-label="置換後の文字"]').click();
  await page.keyboard.type('株式会社');
  if (how === 'all') await page.getByRole('button', { name: 'すべて置換' }).click();
  else for (let i = 0; i < 5; i++) { await page.getByRole('button', { name: '置換', exact: true }).click(); await page.waitForTimeout(150); }
  await page.waitForTimeout(400);
  console.log(how, '→ count', await page.locator('.ssg-find-bar-count').textContent(), '| buttons disabled:', await page.getByRole('button', { name: 'すべて置換' }).isDisabled(), '| focus:', await ae());
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  console.log('Esc → bar open:', await page.locator('.ssg-find-bar').count(), '| focus:', await ae());
  await page.keyboard.press('Control+z'); await page.waitForTimeout(300);
  console.log('Ctrl+Z → rows:', JSON.stringify(await page.evaluate(() => window.__rows().map((r) => r.maker))));
  await browser.close();
})();
