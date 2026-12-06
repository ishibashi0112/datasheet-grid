// 編集中に loading が true になると、確定した値が書かれない
const { chromium } = require('playwright');
const url = process.argv[2] || 'http://localhost:5681/min.html';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
  const logs = []; page.on('console', (m) => { if (m.type() !== 'debug') logs.push(m.type() + ' ' + m.text()); }); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.goto(url);
  await page.waitForSelector('[data-row-key="R001"]');
  const cell = await page.locator('[data-row-key="R003"] [data-ssg-col-key="memo"]').boundingBox();
  await page.mouse.click(cell.x + 20, cell.y + 10);
  await page.keyboard.type('abc');
  await page.evaluate(() => window.setLoading(true)); // 自動の再読み込みなどで loading が始まる
  await page.waitForTimeout(300);
  const ed = await page.evaluate(() => ({ tag: document.activeElement.tagName, value: document.activeElement.value }));
  await page.keyboard.type('def');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const memo = await page.evaluate(() => window.getRows().find((r) => r.id === 'R003').memo);
  console.log('editor during loading:', JSON.stringify(ed), '→ after Enter R003.memo =', JSON.stringify(memo));
  console.log(logs.filter((l) => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
