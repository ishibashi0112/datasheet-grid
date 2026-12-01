const { chromium } = require('playwright');
(async () => {
  const label = process.argv[2];
  const q = process.argv[3] || '';
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 700, height: 460 }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', (m) => logs.push(m.type() + ': ' + m.text().slice(0, 200)));
  page.on('pageerror', (e) => logs.push('pageerror: ' + e));
  await page.goto('http://localhost:3623/' + q, { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  await page.evaluate(() => window.__grid.setScrollPosition({ left: 60 }));
  await page.waitForTimeout(500);
  await page.screenshot({ path: `../shots/70-min-${label}.png` });
  const bg = await page.evaluate(() => { const c = document.querySelector('.ssg-body-row[data-row-key="4"] .ssg-body-cell[data-ssg-col-key="name"]'); return c && { cls: c.className, bg: getComputedStyle(c).backgroundColor }; });
  console.log(label, JSON.stringify(bg), logs.filter((l) => !l.startsWith('debug') && !l.includes('vite') && !l.includes('React DevTools')));
  await browser.close();
})();
