const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 700, height: 420 } });
  const msgs = [];
  page.on('console', (m) => { if (!/\[vite\]|DevTools/.test(m.text())) msgs.push(`[${m.type()}] ${m.text()}`) });
  await page.goto('http://localhost:5656/#min-ms-group');
  await page.waitForSelector('.ssg-body-cell');
  await page.waitForTimeout(500);
  await page.screenshot({ path: '../../shots/min-ms-group.png' });
  const groups = await page.evaluate(() => window.__grid.getGroupRows().map((g) => [g.label, g.leafCount, JSON.stringify(g.value), g.aggregates]));
  console.log('groups', JSON.stringify(groups));
  await page.goto('http://localhost:5656/#min-ms-sort');
  await page.waitForSelector('.ssg-body-cell');
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'tags', direction: 'asc' }] }));
  await page.waitForTimeout(400);
  const order = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].map((r) => r.innerText.replace(/\s+/g, ' ')));
  console.log('sorted asc', JSON.stringify(order));
  await page.screenshot({ path: '../../shots/min-ms-sort.png' });
  // 列フィルターの値の一覧で A だけ
  await page.evaluate(() => window.__grid.applyState({ sort: [], filters: { columnFilters: { tags: { kind: 'set', values: ['a'] } } } }));
  await page.waitForTimeout(400);
  console.log('filter a', await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].map((r) => r.innerText.replace(/\s+/g, ' '))));
  console.log(msgs.join('\n'));
  await browser.close();
})();
