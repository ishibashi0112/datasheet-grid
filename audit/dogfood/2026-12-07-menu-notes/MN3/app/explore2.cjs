const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 820 } });
  await page.goto('http://localhost:5783/?rows=2000');
  await page.waitForTimeout(3000);
  const info = await page.evaluate(() => {
    const c = document.querySelector('[role="gridcell"]');
    const row = c.closest('[role="row"]');
    return { row: row.outerHTML.slice(0, 500), rowattrs: [...row.attributes].map(a=>a.name+'='+a.value) };
  });
  console.log(JSON.stringify(info, null, 1));
  await browser.close();
})();
