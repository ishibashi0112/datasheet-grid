const { chromium } = require('playwright');
const st = (page) => page.evaluate(() => {
  const g = window.__grid.current;
  const ac = g.getActiveCell();
  const el = ac && document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${ac.row}"]`);
  return { ac: ac && ac.row, key: el ? el.dataset.rowKey : null, top: document.querySelector('.ssg-scroll-container').scrollTop };
});
(async () => {
  const browser = await chromium.launch();
  for (const q of ['?notify=1', '?notify=1&follow=row']) {
    const page = await browser.newPage({ viewport: { width: 700, height: 520 } });
    await page.goto('http://localhost:5632/repro.html' + q);
    await page.waitForSelector('.ssg-body-row[data-pane="center"]');
    await page.waitForTimeout(300);
    const third = await page.evaluate(() => { const e = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="2"]'); const c = e.querySelector('[role=gridcell]:last-child').getBoundingClientRect(); return { key: e.dataset.rowKey, x: c.x + 20, y: c.y + 10 }; });
    await page.mouse.click(third.x, third.y);
    await page.waitForTimeout(200);
    const before = await st(page);
    const t = await page.evaluate(() => { const e = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="0"]'); const b = e.querySelector('.ssg-tree-toggle'); const r = b.getBoundingClientRect(); return { key: e.dataset.rowKey, x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.click(t.x, t.y);
    await page.waitForTimeout(500);
    const after = await st(page);
    console.log(`${q}: active before ${before.key}@${before.ac} → after opening A: ${after.key}@${after.ac} (top ${after.top}); app sees active=${await page.textContent('[data-testid=active]')}`);
    await page.close();
  }
  // グループ(1.8.0 からある行グルーピング)で同じ操作
  for (const q of ['?group=1', '?group=1&follow=row']) {
    const page = await browser.newPage({ viewport: { width: 700, height: 520 } });
    await page.goto('http://localhost:5632/repro.html' + q);
    await page.waitForSelector('.ssg-body-row[data-pane="center"]');
    await page.evaluate(() => { const g = window.__grid.current; g.collapseAllGroups(); });
    await page.waitForTimeout(300);
    // グループ C を開いて、その 1 行目をアクティブに
    const groups = await page.evaluate(() => window.__grid.current.getGroupRows().map((g) => g.groupKey));
    await page.evaluate((k) => window.__grid.current.setGroupCollapsed(k, false), groups[2]);
    await page.waitForTimeout(300);
    const leaf = await page.evaluate(() => { const e = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="3"]'); const c = e.querySelector('[role=gridcell]:last-child').getBoundingClientRect(); return { key: e.dataset.rowKey, x: c.x + 20, y: c.y + 10 }; });
    await page.mouse.click(leaf.x, leaf.y);
    await page.waitForTimeout(200);
    const before = await st(page);
    const t = await page.evaluate(() => { const e = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="0"]'); const b = e.querySelector('button'); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, html: b.outerHTML.slice(0, 120) }; });
    await page.mouse.click(t.x, t.y);
    await page.waitForTimeout(500);
    const after = await st(page);
    console.log(`${q}: leaf ${leaf.key}; active before ${before.key}@${before.ac} top ${before.top} → after opening group A: ${after.key}@${after.ac} top ${after.top}`);
    await page.close();
  }
  await browser.close();
})();
