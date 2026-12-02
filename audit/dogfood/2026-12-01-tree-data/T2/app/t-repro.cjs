const { chromium } = require('playwright');
const SHOTS = __dirname + '/../shots/';
const st = (page) => page.evaluate(() => {
  const g = window.__grid.current;
  const ac = g.getActiveCell();
  const el = ac && document.querySelector(`.ssg-body-row[data-pane="center"][data-row-index="${ac.row}"]`);
  return { ac: ac && ac.row, key: el ? el.dataset.rowKey : null, top: document.querySelector('.ssg-scroll-container').scrollTop, range: g.getVisibleRowRange() };
});
const rowY = (page, key) => page.evaluate((k) => { const e = document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"]`); if (!e) return null; const sc = document.querySelector('.ssg-scroll-container').getBoundingClientRect(); const r = e.getBoundingClientRect(); return { y: Math.round(r.top - sc.top), visible: r.top >= sc.top + 30 && r.bottom <= sc.bottom }; }, key);
(async () => {
  const browser = await chromium.launch();
  for (const q of ['', '?follow=row', '?group=1', '?group=1&follow=row']) {
    const page = await browser.newPage({ viewport: { width: 700, height: 520 } });
    const logs = [];
    page.on('console', (m) => { if (!m.text().includes('[vite]') && !m.text().includes('DevTools')) logs.push(m.text()); });
    page.on('pageerror', (e) => logs.push('pageerror ' + e.message));
    await page.goto('http://localhost:5632/repro.html' + q);
    await page.waitForSelector('.ssg-body-row[data-pane="center"]');
    await page.waitForTimeout(300);
    // 3 行目(フォルダC か グループ C)の名前のセルを押す
    const third = await page.evaluate(() => { const e = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="2"]'); const c = e.querySelector('[role=gridcell]:last-child').getBoundingClientRect(); return { key: e.dataset.rowKey, x: c.x + 20, y: c.y + 10 }; });
    await page.mouse.click(third.x, third.y);
    await page.waitForTimeout(200);
    const before = await st(page);
    // 1 行目の開閉の印を押す
    const t = await page.evaluate(() => { const e = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="0"]'); const b = e.querySelector('.ssg-tree-toggle, button'); const r = b.getBoundingClientRect(); return { key: e.dataset.rowKey, x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await page.mouse.click(t.x, t.y);
    await page.waitForTimeout(500);
    const after = await st(page);
    const firstRow = await rowY(page, t.key);
    console.log(`${q || '(tree)'}: clicked ${third.key}; active before ${before.key}@${before.ac} top=${before.top} → after toggle of ${t.key}: active ${after.key}@${after.ac} top=${after.top}; toggled row visible=${firstRow ? firstRow.visible : 'not rendered'}`);
    await page.screenshot({ path: SHOTS + `repro-toggle${q.replace(/[?&=]/g, '_')}.png` });
    if (!q.includes('group')) {
      // revealRow: 一度読み直して、C をアクティブにしてから A-15 を見せる
      await page.reload();
      await page.waitForSelector('.ssg-body-row[data-pane="center"]');
      await page.waitForTimeout(300);
      const c3 = await page.evaluate(() => { const e = document.querySelector('.ssg-body-row[data-pane="center"][data-row-index="2"]'); const c = e.querySelector('[role=gridcell]:last-child').getBoundingClientRect(); return { x: c.x + 20, y: c.y + 10 }; });
      await page.mouse.click(c3.x, c3.y);
      await page.waitForTimeout(200);
      await page.click('[data-testid=reveal]');
      await page.waitForTimeout(600);
      const a = await st(page);
      console.log(`   revealRow('A-15') with active on C: ${await page.textContent('[data-testid=log]')}; A-15 ${JSON.stringify(await rowY(page, 'A-15'))}; active ${a.key}@${a.ac}; range ${JSON.stringify(a.range)}`);
      await page.screenshot({ path: SHOTS + `repro-reveal${q.replace(/[?&=]/g, '_')}.png` });
    }
    if (logs.length) console.log('   LOGS: ' + logs.join(' | '));
    await page.close();
  }
  await browser.close();
})();
