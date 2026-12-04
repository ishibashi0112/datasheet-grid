const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto('http://localhost:3662/min', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  await page.tap('button:text-is("Replace…")');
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
  console.log(res);
  await page.screenshot({ path: __dirname + '/../../shots/min-overlap.png' });
  await browser.close();
})();
