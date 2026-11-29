const { open } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open('http://localhost:5602/repro.html?case=cfdark', { viewport: { width: 700, height: 600 } });
  await page.screenshot({ path: 'shots/r04-cfdark-v151.png', clip: { x: 0, y: 80, width: 400, height: 420 } });
  const c = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row')].slice(0, 20).map((r) => [...r.querySelectorAll('.ssg-body-cell')].slice(0, 2).map((c) => `${getComputedStyle(c).backgroundColor}/${getComputedStyle(c).color}`).join(' | ')).filter((_, i) => i % 5 === 0));
  console.log(c.join('\n'));
  await browser.close();
})();
