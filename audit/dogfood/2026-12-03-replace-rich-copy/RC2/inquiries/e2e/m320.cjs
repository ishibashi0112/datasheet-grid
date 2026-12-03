const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open('/', { mobile: true, viewport: { width: 320, height: 640 }, dsf: 2 });
  await page.tap('[data-testid="btn-replace"]');
  await page.waitForSelector(L.F.repl);
  await page.keyboard.type('Yamada Shoji K.K.');
  await L.waitCount(page);
  await page.tap(L.F.check);
  await page.waitForTimeout(300);
  const g = await page.evaluate(() => { const b = document.querySelector('.ssg-find-bar').getBoundingClientRect(); const root = document.querySelector('.ssg-root').getBoundingClientRect(); const over = [...document.querySelectorAll('.ssg-find-bar *')].filter((e) => { const r = e.getBoundingClientRect(); return r.right > b.right + 0.5 || r.left < b.left - 0.5; }).map((e) => e.className || e.tagName); return { bar: [Math.round(b.left), Math.round(b.right), Math.round(b.height)], root: [root.left, root.right], docW: document.documentElement.scrollWidth, overflow: over }; });
  console.log(g);
  await L.shot(page, 'm320.png', { clip: { x: 0, y: 200, width: 320, height: 260 } });
  await browser.close();
})();
