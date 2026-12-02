const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open({ dsf: 2 });
  await page.locator('.ssg-body-row[data-pane="center"][data-row-key="sales-d2-s2"] .ssg-tree-toggle').click();
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__app.grid().setScrollPosition({ top: 250 }));
  await page.waitForTimeout(300);
  const box = await page.locator('.ssg-scroll-container').boundingBox();
  await page.screenshot({ path: '../../shots/32-indent-zoom.png', clip: { x: box.x, y: box.y, width: 420, height: 420 } });
  const al = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 16).map((r) => { const c = r.querySelector('.ssg-tree-cell'); const v = c.querySelector('.ssg-cell-value'); return `${r.dataset.ssgTreeLevel} ${v.textContent} left=${Math.round(v.getBoundingClientRect().left - c.getBoundingClientRect().left)}`; }));
  console.log(al.join('\n'));
  await browser.close();
})();
