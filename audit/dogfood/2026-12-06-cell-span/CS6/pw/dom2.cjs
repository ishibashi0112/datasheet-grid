const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 950 } });
  await page.goto(`http://127.0.0.1:${process.argv[2]}/?scene=main`);
  await page.waitForTimeout(1500);
  const html = await page.evaluate(() => {
    const h = document.querySelector('[role="columnheader"][data-ssg-col-key="qty"]') || [...document.querySelectorAll('[role="columnheader"]')].find(e=>e.textContent.includes('数量'));
    const pager = document.querySelector('.ssg-pager');
    const grp = [...document.querySelectorAll('.ssg-col-group-cell')].map(e=>e.outerHTML.slice(0,400)).join('\n');
    return h.outerHTML.slice(0, 1500) + '\n\nPAGER\n' + pager.outerHTML.slice(0, 1500) + '\n\nGROUP\n' + grp;
  });
  console.log(html);
  await browser.close();
})();
