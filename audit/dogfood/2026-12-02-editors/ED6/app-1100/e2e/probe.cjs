const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
  await page.goto('http://localhost:5656/#orders');
  await page.waitForSelector('.ssg-body-cell');
  const html = await page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row[data-pane="center"]');
    const left = document.querySelector('.ssg-body-row[data-pane="left"]');
    return { center: row.outerHTML.slice(0, 1500), left: left?.outerHTML.slice(0, 800), header: document.querySelector('[role="columnheader"]').outerHTML.slice(0, 800) };
  });
  console.log(JSON.stringify(html, null, 1));
  await browser.close();
})();
