const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 1 });
  await page.goto('http://localhost:5632/?arrive=0');
  await page.waitForSelector('.ssg-body-row');
  await page.waitForTimeout(500);
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row:not([data-pane="left"])')].slice(0, 3);
    return rows.map((r) => r.outerHTML.slice(0, 3000));
  });
  console.log(info.join('\n\n'));
  const panes = await page.evaluate(() => [...new Set([...document.querySelectorAll('.ssg-body-row')].map(r => r.getAttribute('data-pane')))]);
  console.log('panes', panes);
  const grid = await page.evaluate(() => { const g = document.querySelector('[role=treegrid],[role=grid]'); return g && g.outerHTML.slice(0, 400); });
  console.log(grid);
  await browser.close();
})();
