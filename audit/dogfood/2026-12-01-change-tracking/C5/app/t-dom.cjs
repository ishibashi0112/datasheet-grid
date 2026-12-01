const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 800 } })).newPage();
  await page.goto('http://127.0.0.1:5625/');
  await page.waitForSelector('.ssg-body-cell');
  const html = await page.evaluate(() => {
    const row = document.querySelector('.ssg-body-row');
    const rows = [...document.querySelectorAll('.ssg-body-row')].slice(0,3).map(r => r.outerHTML.slice(0, 600));
    const hdr = document.querySelector('[class*="row-header-cell"]');
    return { rows, hdr: hdr && hdr.outerHTML.slice(0, 400), panes: [...new Set([...document.querySelectorAll('[data-pane]')].map(e => e.getAttribute('data-pane')+':'+e.className))].slice(0,10) };
  });
  console.log(JSON.stringify(html, null, 1));
  await browser.close();
})();
