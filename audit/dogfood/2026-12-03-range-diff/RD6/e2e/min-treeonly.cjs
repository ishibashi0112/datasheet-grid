const { chromium } = require('playwright');
const path = require('path');
const { sleep, attachLogs } = require('./lib.cjs');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 600, height: 500 } });
  const logs = [];
  attachLogs(page, logs);
  for (const t of ['1', '0']) {
    await page.goto(`http://localhost:5676/min.html?mode=treeonly&tree=${t}`);
    await page.waitForSelector('.ssg-root');
    await sleep(800);
    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-pane="center"].ssg-body-row')].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((r) => r.innerText.replace(/\n/g, '|')));
    console.log('tree=' + t, JSON.stringify(rows), (await page.locator('.ssg-bar--bottom').innerText().catch(() => '')).replace(/\n/g, ' '));
    await page.screenshot({ path: path.join(__dirname, '..', 'out', 'combos', `min-treeonly-${t}.png`) });
  }
  console.log(JSON.stringify(logs));
  await browser.close();
})();
