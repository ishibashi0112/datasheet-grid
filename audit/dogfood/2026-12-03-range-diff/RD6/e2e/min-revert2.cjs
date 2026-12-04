const { chromium } = require('playwright');
const { sleep } = require('./lib.cjs');
const query = process.argv[2] || '';
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 100)); });
  await page.goto('http://localhost:5676/min.html' + query);
  await page.waitForSelector('.ssg-body-row');
  await sleep(500);
  const info = () => page.evaluate(() => {
    const m = window.__min;
    const ids = m.rows.map((r) => r.id);
    const h = m.ref.current;
    const c = h.getChanges();
    return { len: ids.length, dupIds: ids.length - new Set(ids).size, tail: ids.slice(-6).join(','), has9001: ids.includes(9001), has3: ids.includes(3), added: c.addedCount, removed: c.removedCount, bar: document.querySelector('.ssg-bar--bottom')?.innerText.split('\n').slice(0, 4).join(' ') };
  });
  console.log(query, 'before', JSON.stringify(await info()));
  await page.click('#revert');
  await sleep(800);
  console.log(query, 'after ', JSON.stringify(await info()));
  await page.evaluate(() => window.__min.ref.current.undo());
  await sleep(500);
  console.log(query, 'undo  ', JSON.stringify(await info()));
  console.log('console', errs.length);
  await browser.close();
})();
