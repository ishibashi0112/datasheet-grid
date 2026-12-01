// 最小再現: 親の列のセルで Delete → '' が書かれ、「親のキーが rows に無い」の警告
const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const logs = [];
  page.on('console', (m) => m.type() !== 'debug' && !m.text().includes('DevTools') && logs.push(`[${m.type()}] ${m.text()}`));
  await page.goto('http://127.0.0.1:5636/min.html?mode=tree');
  await page.waitForSelector('.ssg-tree-cell');
  const b = await page.locator('.ssg-body-row[data-row-key="r3"] [data-ssg-col-key="parentId"]').boundingBox();
  await page.mouse.click(b.x + 30, b.y + b.height / 2);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  console.log('r3 の parentId:', JSON.stringify(await page.evaluate(() => window.__rows.find((r) => r.id === 'r3').parentId)), 'aria-level', await page.evaluate(() => document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="r3"]').getAttribute('aria-level')));
  console.log(logs.join('\n'));
  await browser.close();
})();
