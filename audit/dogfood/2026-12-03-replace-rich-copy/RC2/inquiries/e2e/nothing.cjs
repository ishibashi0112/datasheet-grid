const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open('/');
  const r = await page.evaluate(async () => { const h = window.__rc2.handle(); h.openFind({ query: 'zzzzqq', replace: true }); return h.replaceAll('x'); });
  await page.waitForTimeout(300);
  console.log(r, await L.findState(page));
  // tooltips text in English when hovering toggle
  await page.hover(L.F.toggle);
  await page.waitForTimeout(900);
  console.log('tooltip', await page.evaluate(() => [...document.querySelectorAll('[role="tooltip"], .ssg-tooltip')].map((e) => e.textContent)));
  await L.shot(page, 'tooltip-toggle.png', { clip: { x: 900, y: 140, width: 500, height: 160 } });
  await browser.close();
})();
