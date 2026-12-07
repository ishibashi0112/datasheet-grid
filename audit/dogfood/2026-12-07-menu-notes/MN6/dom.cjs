const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 800 } });
  await page.goto('http://127.0.0.1:5786/?motion=off', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ssg-body-cell');
  const html = await page.evaluate(() => {
    const row = document.querySelector('[data-pane="center"].ssg-body-row');
    const left = document.querySelector('[data-pane="left"].ssg-body-row');
    return { center: row.outerHTML.slice(0, 2500), left: left.outerHTML.slice(0, 1500), rootAttrs: [...document.querySelector('.ssg-root').attributes].map(a => a.name + '=' + a.value) };
  });
  console.log(JSON.stringify(html, null, 1));
  await browser.close();
})();
