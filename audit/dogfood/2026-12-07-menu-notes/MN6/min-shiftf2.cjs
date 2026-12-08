// 最小の再現の実行: セルを押して Shift+F2 → すぐに「確認」と打って Ctrl+Enter。
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://127.0.0.1:5786/min-shiftf2.html';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('console', (m) => console.log('[console]', m.type(), m.text()));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  await page.getByText('ノート').click();
  await page.keyboard.press('Shift+F2');
  await page.keyboard.type('check');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  console.log(JSON.stringify(await page.evaluate(() => window.__state)));
  await browser.close();
})();
