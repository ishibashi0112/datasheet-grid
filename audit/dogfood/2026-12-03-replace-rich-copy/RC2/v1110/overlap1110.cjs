const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });
  await ctx.route('http://v1110.local/**', (route) => {
    const p = new URL(route.request().url()).pathname;
    const file = path.join(__dirname, p === '/' ? 'index.html' : p);
    route.fulfill({ body: fs.readFileSync(file), contentType: file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'text/javascript' : 'text/html' });
  });
  const page = await ctx.newPage();
  await page.goto('http://v1110.local/');
  await page.waitForSelector('.ssg-body-cell');
  await page.tap('button:text-is("Find…")');
  await page.waitForSelector('.ssg-find-bar');
  await page.keyboard.type('Acme Corp.');
  await page.waitForTimeout(400);
  const res = [];
  for (let i = 0; i < 8; i++) {
    res.push(await page.evaluate(() => {
      const bar = document.querySelector('.ssg-find-bar').getBoundingClientRect();
      const cell = document.querySelector('.ssg-find-mark--current')?.closest('.ssg-body-cell');
      if (!cell) return 'none';
      const m = cell.getBoundingClientRect();
      const ix = Math.max(0, Math.min(bar.right, m.right) - Math.max(bar.left, m.left));
      const iy = Math.max(0, Math.min(bar.bottom, m.bottom) - Math.max(bar.top, m.top));
      return `${document.querySelector('.ssg-find-bar-count').textContent} covered ${Math.round(ix * iy / (m.width * m.height) * 100)}%`;
    }));
    await page.keyboard.press('Shift+Enter');
    await page.waitForTimeout(300);
  }
  console.log('1.11.0 search-only', res);
  await page.screenshot({ path: path.join(__dirname, '../shots/v1110-overlap.png') });
  await browser.close();
})();
