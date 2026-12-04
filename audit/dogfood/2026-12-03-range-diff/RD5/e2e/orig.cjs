const { open, shot } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open(`http://localhost:5675/?presence=off`, { dsf: 2 });
  await page.evaluate(() => { const a = window.__app; a.setExtra([{ id: 'around-removed', rowKeys: ['S-00281', 'S-00283'], columnKeys: ['staff', 'store'], label: '削除の前後', color: '#0891b2' }]); a.flush(); });
  await page.locator('label', { hasText: '前の値' }).locator('input').check();
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 65 * 36 - 100; });
  await page.waitForTimeout(400);
  const cell = page.locator('.ssg-body-row[data-row-key="S-00066"] [data-ssg-col-key="slot"]');
  const bb = await cell.boundingBox();
  await page.screenshot({ path: __dirname + '/../shots/orig-zoom-' + (process.argv[2]||'solid') + '.png', clip: { x: bb.x - 150, y: bb.y - 40, width: 700, height: 120 } });
  const info = await cell.evaluate((el) => { const v = el.querySelector('.ssg-cell-value'), o = el.querySelector('.ssg-diff-original'); const r = (e) => { const b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)]; }; return { cell: r(el), value: r(v), orig: r(o), valueStyle: getComputedStyle(v).overflow + ' ' + getComputedStyle(v).flexShrink, display: getComputedStyle(el).display }; });
  console.log(info);
  // 削除の行をはさむ範囲の箱
  await page.locator('label', { hasText: '前の値' }).locator('input').uncheck();
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 282 * 36 - 200; });
  await page.waitForTimeout(400);
  const boxes = await page.evaluate(() => [...document.querySelectorAll('[data-ssg-range-decoration="around-removed"]')].map((e) => ({ style: e.getAttribute('style'), label: e.textContent })));
  console.log(boxes);
  const r = page.locator('.ssg-body-row[data-row-key="S-00282"][data-pane="center"]');
  const rb = await r.boundingBox();
  await page.screenshot({ path: __dirname + '/../shots/around-removed-zoom.png', clip: { x: rb.x + 200, y: rb.y - 60, width: 500, height: 160 } });
  await browser.close();
})();
