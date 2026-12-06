const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 600 } });
  for (const w of [1100, 1010, 1003, 1002]) {
    await page.goto(`http://localhost:5684/min-pager.html?w=${w}`);
    await page.waitForSelector('.ssg-pager');
    const barW = await page.evaluate(() => document.querySelector('.ssg-bar--paged').getBoundingClientRect().width);
    const used = await page.evaluate(() => [...document.querySelector('.ssg-bar--paged .ssg-bar-container').children].reduce((s, c) => s + c.getBoundingClientRect().width, 0));
    console.log(`width ${w}: bar ${barW}px, children total ${Math.round(used)}px, 表示件数 visible =`, await page.locator('.ssg-pager-size-select').isVisible());
  }
  await page.goto(`http://localhost:5684/min-pager.html?w=900`);
  await page.waitForSelector('.ssg-pager');
  const used = await page.evaluate(() => [...document.querySelector('.ssg-bar--paged .ssg-bar-container').children].map((c) => Math.round(c.getBoundingClientRect().width)));
  console.log('width 900 children widths:', JSON.stringify(used));
  await browser.close();
})();
