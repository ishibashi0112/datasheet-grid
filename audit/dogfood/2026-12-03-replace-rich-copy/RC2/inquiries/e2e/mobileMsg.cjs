const L = require('./lib.cjs');
(async () => {
  await L.resetServer();
  const { browser, page } = await L.open('/', { mobile: true, viewport: { width: 390, height: 844 }, dsf: 2 });
  await page.tap('[data-testid="btn-replace"]');
  await page.waitForSelector(L.F.repl);
  await page.keyboard.type('Sato Haruka');
  await L.waitCount(page);
  await page.tap(L.F.repl);
  await page.keyboard.type('Kato Haruka');
  await page.tap('.ssg-find-bar button:text-is("Replace all")');
  await page.waitForTimeout(800);
  console.log(await L.findState(page));
  const g = await page.evaluate(() => { const b = document.querySelector('.ssg-find-bar').getBoundingClientRect(); const m = document.querySelector('.ssg-find-bar-message'); const mr = m.getBoundingClientRect(); return { bar: [b.x, b.y, b.width, b.height], msg: [mr.width, mr.height, m.scrollWidth, m.clientWidth], docW: document.documentElement.scrollWidth }; });
  console.log(g);
  await L.shot(page, 'm-skip-msg.png', { clip: { x: 0, y: 250, width: 390, height: 300 } });
  await browser.close();
})();
