const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
  await page.goto('http://localhost:5646/#orders');
  await page.waitForTimeout(1000);
  const html = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row')].slice(0, 3).map((r) => r.outerHTML.slice(0, 1500));
    const bar = document.querySelector('.ssg-bar--bottom')?.outerHTML.slice(0, 1500);
    return { rows, bar };
  });
  console.log(JSON.stringify(html, null, 1));
  await browser.close();
})();
