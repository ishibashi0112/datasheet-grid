const { chromium } = require('/opt/node-tools/node_modules/playwright');
const BASE = process.env.BASE || 'http://localhost:5775/';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const logs = []; page.on('console', (m) => logs.push(m.type() + ' ' + m.text().split('\n').slice(0, 3).join(' ⏎ ').slice(0, 400)));
  await page.goto(BASE + 'min.html?case=warn');
  await page.waitForFunction(() => window.__grid && document.querySelector('.ssg-header-filter-input'));
  await page.waitForTimeout(500);
  // 店舗のボタンを押してフィルター画面
  await page.locator('[data-ssg-header-filter-key="shop"] .ssg-header-filter-summary').click();
  await page.waitForTimeout(800);
  console.log('popover=', JSON.stringify((await page.locator('.ssg-filter-popover').innerText()).replace(/\n/g, '|')));
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n') || '(警告なし)');
  await browser.close();
})();
