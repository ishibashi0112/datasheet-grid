// minimal repro of focus loss after "Replace all" removes all matches
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ' ' + m.text()));
  await page.goto('http://localhost:3662/min', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  await page.locator('[data-row-key="r2"] [data-ssg-col-key="name"]').click();
  await page.keyboard.press('Control+h');
  await page.waitForSelector('input[aria-label="置換後の文字"]');
  await page.keyboard.type('Acme Corp.');
  await page.waitForTimeout(400);
  await page.fill('input[aria-label="置換後の文字"]', 'Acme Inc.');
  await page.locator('.ssg-find-bar button', { hasText: /^すべて置換$/ }).click();
  await page.waitForTimeout(600);
  const r = await page.evaluate(() => ({ active: document.activeElement.tagName, msg: document.querySelector('.ssg-find-bar-message')?.textContent, count: document.querySelector('.ssg-find-bar-count')?.textContent }));
  console.log('after Replace all:', r);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  console.log('Esc closes bar?', !(await page.$('.ssg-find-bar')));
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(300);
  console.log('Ctrl+Z undid?', await page.evaluate(() => globalThis.__min.rows().filter((x) => x.name === 'Acme Corp.').length));
  // same with keyboard: Tab to the button and press Enter
  console.log(logs.filter((l) => !/DevTools|HMR/.test(l)).join('\n'));
  await browser.close();
})();
