// 最小再現: operators: true + filterConditions 既定(1)の文字の列で、キーだけでは「で始まる」などを選べない
const { chromium } = require('/opt/node-tools/node_modules/playwright');
const BASE = process.env.BASE || 'http://localhost:5775/';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(BASE + 'min.html?case=ops1');
  await page.waitForFunction(() => window.__grid && document.querySelector('.ssg-header-filter-input'));
  const fe = () => page.evaluate(() => `${document.activeElement.tagName}.${document.activeElement.className.split(' ')[0]} "${document.activeElement.getAttribute('aria-label') ?? ''}"`);
  const name = page.locator('[data-ssg-header-filter-key="name"] .ssg-header-filter-input');
  await name.click();
  const seen = new Set();
  for (let i = 0; i < 6; i++) { await page.keyboard.press(i < 3 ? 'Tab' : 'Shift+Tab'); seen.add(await fe()); }
  console.log('Tab / Shift+Tab で止まった所:', [...seen].join(' / '));
  await name.click();
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(600);
  console.log('担当で Alt+↓ のフィルター画面:', JSON.stringify((await page.locator('.ssg-filter-popover').innerText()).replace(/\n/g, '|')));
  console.log('条件のボタン:', await page.locator('[data-ssg-header-filter-key="name"] select').evaluate((s) => `tabindex=${s.getAttribute('tabindex')} options=${[...s.options].map((o) => o.text).join(',')}`));
  await browser.close();
})();
