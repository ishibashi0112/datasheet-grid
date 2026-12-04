const { chromium } = require('playwright');
const { sleep } = require('./lib.cjs');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 500, height: 1000 } });
  await page.goto('http://localhost:5676/min.html?newRow=1&h=900');
  await page.waitForSelector('.ssg-body-row');
  await sleep(500);
  await page.click('#revert');
  await sleep(600);
  const info = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.ssg-body-row')].filter((r) => r.getAttribute('data-row-key') === '1');
    const grid = document.querySelector('[role="grid"], [role="treegrid"]');
    return { copies: rows.map((r) => ({ pane: r.getAttribute('data-pane'), aria: r.getAttribute('aria-rowindex'), idx: r.getAttribute('data-row-index'), t: r.style.transform, vis: getComputedStyle(r).visibility, hidden: r.getAttribute('aria-hidden') })), rowcount: grid?.getAttribute('aria-rowcount'), roleRows: document.querySelectorAll('[role="row"]').length };
  });
  console.log(JSON.stringify(info));
  const snap = await page.accessibility?.snapshot?.().catch(() => null);
  await browser.close();
})();
