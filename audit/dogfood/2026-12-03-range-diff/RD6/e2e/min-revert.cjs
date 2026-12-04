const { chromium } = require('playwright');
const { sleep } = require('./lib.cjs');
const query = process.argv[2] || '';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') m.args()[1]?.jsonValue().then((v) => errs.push(m.text().slice(0, 40) + ' key=' + v)).catch(() => errs.push(m.text().slice(0, 60))); });
  await page.goto('http://localhost:5676/min.html' + query);
  await page.waitForSelector('.ssg-body-row');
  await sleep(500);
  const count = () => page.evaluate(() => { const keys = [...document.querySelectorAll('[data-pane="center"].ssg-body-row')].map((r) => r.getAttribute('data-row-key')); return { n: keys.length, keys: keys.join(','), bar: document.querySelector('.ssg-bar--bottom')?.innerText.split('\n').slice(0, 3).join(' ') }; });
  console.log(query, 'before', JSON.stringify(await count()));
  await page.click('#revert');
  await sleep(600);
  console.log(query, 'after ', JSON.stringify(await count()));
  console.log(query, 'console', errs.length, errs.slice(0, 2));
  await browser.close();
})();
