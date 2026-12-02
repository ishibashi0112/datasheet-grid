const { chromium } = require('playwright');
const st = (page) => page.evaluate(() => {
  const g = window.__grid.current;
  const ac = g.getActiveCell();
  const el = ac && document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${ac.row}"]`);
  return { ac: ac && ac.row, key: el ? el.dataset.rowKey : null };
});
(async () => {
  const browser = await chromium.launch();
  for (const q of ['?follow=row&pad=5000', '?pad=5000']) {
    for (const how of ['setTreeRowOpen-close', 'setTreeRowOpen-open', 'revealRow']) {
      const page = await browser.newPage({ viewport: { width: 700, height: 520 } });
      await page.goto('http://localhost:5632/repro.html' + q);
      await page.waitForSelector('.ssg-body-row[data-pane="center"]');
      await page.waitForTimeout(300);
      if (how === 'setTreeRowOpen-close') { await page.evaluate(() => window.__grid.current.setTreeRowOpen('A', true)); await page.waitForTimeout(300); }
      await page.evaluate(() => window.__grid.current.scrollToRow(window.__grid.current.getViewRowIndex('C'), { align: 'center' }));
      await page.waitForTimeout(300);
      const c = await page.evaluate(() => { const e = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="C"]'); const r = e.querySelector('[role=gridcell]:last-child').getBoundingClientRect(); return { x: r.x + 20, y: r.y + 10 }; });
      await page.mouse.click(c.x, c.y);
      await page.waitForTimeout(200);
      const b = await st(page);
      if (how === 'setTreeRowOpen-close') await page.evaluate(() => window.__grid.current.setTreeRowOpen('A', false));
      if (how === 'setTreeRowOpen-open') await page.evaluate(() => window.__grid.current.setTreeRowOpen('A', true));
      if (how === 'revealRow') await page.evaluate(() => window.__grid.current.revealRow('A-15'));
      await page.waitForTimeout(600);
      const a = await st(page);
      const cNow = await page.evaluate(() => window.__grid.current.getViewRowIndex('C'));
      console.log(`${q} ${how}: before ${b.key}@${b.ac} → after ${a.key}@${a.ac} (C now @${cNow})`);
      await page.close();
    }
  }
  await browser.close();
})();
