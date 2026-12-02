const { chromium } = require('playwright');
const st = (page) => page.evaluate(() => {
  const g = window.__grid.current;
  const ac = g.getActiveCell();
  const el = ac && document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${ac.row}"]`);
  return { ac: ac && ac.row, key: el ? el.dataset.rowKey : null };
});
(async () => {
  const browser = await chromium.launch();
  for (const q of (process.argv[2] || '?follow=row&pad=1000').split(',')) {
    const page = await browser.newPage({ viewport: { width: 700, height: 520 } });
    await page.goto('http://localhost:5632/repro.html' + q);
    await page.waitForSelector('.ssg-body-row[data-pane="center"]');
    await page.waitForTimeout(500);
    const third = await page.evaluate(() => { const e = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="2"]'); const c = e.querySelector('[role=gridcell]:last-child').getBoundingClientRect(); return { key: e.dataset.rowKey, x: c.x + 20, y: c.y + 10 }; });
    await page.mouse.click(third.x, third.y);
    await page.waitForTimeout(200);
    const before = await st(page);
    const t = await page.evaluate(() => { const e = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="0"]'); const b = e.querySelector('.ssg-tree-toggle'); const r = b.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.click(t.x, t.y);
    await page.waitForTimeout(800);
    const after = await st(page);
    console.log(`${q}: before ${before.key}@${before.ac} → after ${after.key}@${after.ac} (C now @${await page.evaluate(() => window.__grid.current.getViewRowIndex('C'))})`);
    await page.close();
  }
  await browser.close();
})();
