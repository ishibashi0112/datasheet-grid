const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  for (const fc of ['none', 'active']) {
    const page = await browser.newPage({ viewport: { width: 1000, height: 500 }, deviceScaleFactor: 2 });
    await page.emulateMedia({ forcedColors: fc });
    await page.goto('http://localhost:5684/');
    await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
    await page.waitForTimeout(800);
    await page.evaluate(() => (window.__pg4Server.fetchDelay = 4000));
    await page.locator('.actions button', { hasText: '再読み込み' }).click();
    await page.waitForTimeout(500);
    const bar = await page.evaluate(() => {
      const b = document.querySelector('.app > .grid-wrap .ssg-refetch-bar');
      if (!b) return null;
      const s = getComputedStyle(b);
      const r = b.getBoundingClientRect();
      const after = getComputedStyle(b, '::after');
      const before = getComputedStyle(b, '::before');
      return { rect: [r.x, r.y, r.width, r.height].map(Math.round), bg: s.backgroundColor, bgImg: s.backgroundImage.slice(0, 80), after: after.backgroundColor + ' ' + after.content, before: before.backgroundColor + ' ' + before.content, fca: s.forcedColorAdjust };
    });
    console.log(fc, JSON.stringify(bar));
    if (bar) await page.screenshot({ path: `shots/35-refetch-line-${fc}.png`, clip: { x: 16, y: bar.rect[1] - 30, width: 600, height: 60 } });
    await page.close();
  }
  await browser.close();
})();
