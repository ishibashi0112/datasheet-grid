const { chromium } = require('playwright');
const path = require('path');
const { sleep } = require('./lib.cjs');
const query = process.argv[2] || '';
const name = process.argv[3] || 'min';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 500, height: 1000 } });
  await page.goto('http://localhost:5676/min.html' + query);
  await page.waitForSelector('.ssg-body-row');
  await sleep(500);
  await page.screenshot({ path: path.join(__dirname, '..', 'out', `${name}-before.png`) });
  await page.click('#revert');
  await sleep(800);
  await page.screenshot({ path: path.join(__dirname, '..', 'out', `${name}-after.png`) });
  const rows = await page.evaluate(() => [...document.querySelectorAll('[data-pane="center"].ssg-body-row')].map((r) => `${r.getAttribute('data-row-key')}@${r.style.transform}`).slice(-5));
  console.log(rows);
  // 入力行の上で打てるか
  await browser.close();
})();
