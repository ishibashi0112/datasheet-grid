const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 400, height: 440 }, deviceScaleFactor: 1 });
  const logs = []; page.on('console', (m) => logs.push(m.text())); page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
  await page.goto('http://localhost:5671/min/scattered.html');
  await page.waitForSelector('.ssg-range-decoration');
  for (const st of [0, 400, 1500]) {
    await page.evaluate((st) => { document.querySelector('.ssg-scroll-container').scrollTop = st; }, st);
    await page.waitForTimeout(500);
    const r = await page.evaluate(() => {
      const hb = Math.max(...[...document.querySelectorAll('[role="columnheader"]')].map((h) => h.getBoundingClientRect().bottom));
      const sc = document.querySelector('.ssg-scroll-container').getBoundingClientRect();
      return [...document.querySelectorAll('.ssg-range-decoration')].map((f) => { const b = f.getBoundingClientRect(); const vis = b.top >= hb && b.bottom <= sc.bottom; return `${Math.round(b.top)}${vis ? '(見える)' : ''}${f.querySelector('.ssg-range-decoration-label') ? '★名札' : ''}`; }).join(' ');
    });
    console.log('scrollTop', st, r);
    await page.screenshot({ path: `shots/min-scattered-${st}.png` });
  }
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
