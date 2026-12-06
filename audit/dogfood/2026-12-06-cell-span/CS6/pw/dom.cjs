const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
  await page.goto(`http://127.0.0.1:${process.argv[2]}/?scene=main`);
  await page.waitForTimeout(1500);
  const html = await page.evaluate(() => {
    const row = document.querySelector('[data-pane="center"].ssg-body-row');
    const left = document.querySelector('[data-pane="left"].ssg-body-row');
    return row.outerHTML.slice(0, 2500) + '\n\nLEFT\n' + left.outerHTML.slice(0, 1500);
  });
  console.log(html);
  await browser.close();
})();
