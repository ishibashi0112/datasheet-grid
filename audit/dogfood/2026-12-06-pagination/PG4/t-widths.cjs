// 幅を変えたときのページ送りの形(縮む境目・表示件数が消えるか)
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:5684/';

(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 700 } });
  const page = await context.newPage();
  await page.goto(URL);
  await page.waitForFunction(() => window.__pg4?.main.current && !document.querySelector('[role="grid"][aria-busy="true"]'), null, { timeout: 10000 });
  await page.waitForTimeout(500);
  for (const w of [1280, 1200, 1100, 1050, 1000, 960, 900, 800, 700, 600, 500, 420, 360]) {
    await page.setViewportSize({ width: w, height: 700 });
    await page.waitForTimeout(250);
    const r = await page.evaluate(() => {
      const root = document.querySelector('.app > .grid-wrap .ssg-root');
      const nav = root.querySelector('.ssg-pager');
      const vis = (sel) => {
        const e = nav.querySelector(sel);
        if (!e) return 'none';
        const s = getComputedStyle(e);
        const rect = e.getBoundingClientRect();
        return s.display === 'none' || s.visibility === 'hidden' || rect.width === 0 ? 'hidden' : 'shown';
      };
      const bar = nav.parentElement.getBoundingClientRect();
      const groups = [...nav.parentElement.children].map((c) => Math.round(c.getBoundingClientRect().width));
      return {
        rootW: Math.round(root.getBoundingClientRect().width),
        navClass: nav.className.replace('ssg-pager ', ''),
        range: vis('.ssg-pager-range'),
        pages: vis('.ssg-pager-button--page'),
        status: vis('.ssg-pager-status'),
        size: vis('.ssg-pager-size'),
        barH: Math.round(bar.height),
        groups,
        overflow: nav.parentElement.scrollWidth > nav.parentElement.clientWidth + 1,
      };
    });
    console.log(w, JSON.stringify(r));
    if ([1280, 1000, 900, 600, 360].includes(w)) await page.screenshot({ path: `shots/13-width-${w}.png`, clip: { x: 0, y: 600, width: w, height: 100 } });
  }
  await browser.close();
})();
