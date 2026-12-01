const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1400, height: 900 } })).newPage();
  await page.goto('http://localhost:5631/');
  await page.waitForSelector('.ssg-body-row');
  await page.waitForTimeout(500);
  const out = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row')];
    const panes = new Set(rows.map((r) => r.getAttribute('data-pane')));
    const center = rows.find((r) => r.getAttribute('data-pane') !== 'left' && r.getAttribute('data-row-key') === 'sales-d1');
    const leaf = rows.find((r) => r.getAttribute('data-pane') !== 'left' && r.getAttribute('data-row-key') === 'sales-d2-s3');
    const tot = document.querySelector('[class*="total"]');
    return { panes: [...panes], center: center?.outerHTML, leaf: leaf?.outerHTML.slice(0, 1500), total: tot?.outerHTML.slice(0, 1500), n: window.__app.rows().length };
  });
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})();
