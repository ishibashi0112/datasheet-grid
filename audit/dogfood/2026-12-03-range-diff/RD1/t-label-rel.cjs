const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto('http://localhost:5671/');
  await page.waitForSelector('.ssg-range-decoration');
  const out = [];
  for (let i = 0; i < 60; i++) {
    const s = await page.evaluate(() => [...document.querySelectorAll('.ssg-range-decoration')].filter(el => el.querySelector('.ssg-range-decoration-label')).map((el) => {
      const r = el.getBoundingClientRect(); const l = el.querySelector('.ssg-range-decoration-label'); const lr = l.getBoundingClientRect();
      return `${el.dataset.ssgRangeDecoration}:${l.className.replace('ssg-range-decoration-label','').trim()}:dx=${Math.round(lr.left - r.left)},dy=${Math.round(lr.top - r.top)},w=${Math.round(r.width)},lw=${Math.round(lr.width)} style=${l.getAttribute('style')}`;
    }));
    out.push(...s);
    await page.waitForTimeout(100);
  }
  const uniq = [...new Set(out)];
  console.log(uniq.join('\n'));
  await browser.close();
})();
