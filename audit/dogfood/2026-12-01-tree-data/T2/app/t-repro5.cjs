const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  for (const q of ['?wa=sync', '?wa=raf']) {
    const page = await browser.newPage({ viewport: { width: 700, height: 520 } });
    await page.goto('http://localhost:5632/repro.html' + q);
    await page.waitForSelector('.ssg-body-row[data-pane="center"]');
    await page.waitForTimeout(300);
    const third = await page.evaluate(() => { const e = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="2"]'); const c = e.querySelector('[role=gridcell]:last-child').getBoundingClientRect(); return { x: c.x + 20, y: c.y + 10 }; });
    await page.mouse.click(third.x, third.y);
    await page.waitForTimeout(200);
    const t = await page.evaluate(() => { const b = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="0"] .ssg-tree-toggle'); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.click(t.x, t.y);
    await page.waitForTimeout(600);
    const r = await page.evaluate(() => ({ top: document.querySelector('.ssg-scroll-container').scrollTop, ac: window.__grid.current.getActiveCell() }));
    console.log(q, JSON.stringify(r));
    await page.close();
  }
  await browser.close();
})();
