const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 800, height: 400 } })).newPage();
  await page.goto('http://localhost:5764/min.html?s=colspan');
  await page.waitForTimeout(800);
  const cells = () => page.evaluate(() => [...document.querySelectorAll('[data-row-key="2"] .ssg-body-cell')].map((el) => `${el.getAttribute('data-ssg-col-key')}${el.getAttribute('aria-colspan') ? 'x' + el.getAttribute('aria-colspan') : ''}=${el.textContent}`));
  const hb = (t) => page.evaluate((t) => { const el = [...document.querySelectorAll('[role="columnheader"]')].find((e) => e.textContent.trim().startsWith(t)); const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }, t);
  console.log('before', await cells());
  const a = await hb('金額');
  await page.mouse.move(a.x + a.w / 2, a.y + a.h / 2);
  await page.waitForTimeout(300);
  const g = await page.evaluate(() => { const el = [...document.querySelectorAll('[role="columnheader"]')].find((e) => e.textContent.trim().startsWith('金額')).querySelector('.ssg-header-grip'); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const n = await hb('名前');
  await page.mouse.move(g.x, g.y); await page.mouse.down();
  for (let i = 1; i <= 12; i++) { await page.mouse.move(g.x + (n.x + n.w - 5 - g.x) * i / 12, g.y); await page.waitForTimeout(30); }
  await page.mouse.up(); await page.waitForTimeout(800);
  console.log('after moving 金額 next to 名前', await cells(), await page.evaluate(() => [...document.querySelectorAll('[role="columnheader"]')].map((e) => e.textContent.trim().replace('⋮', ''))));
  console.log('export', JSON.stringify(await page.evaluate(() => { const d = window.__min.grid().getExportData({ includeCellSpans: true }); return { cols: d.columns.map((c) => c.key), row2: d.rows[1].map((c) => c.text), spans: d.cellSpans }; })));
  await page.screenshot({ path: __dirname + '/shots/m02_colspan.png', clip: { x: 0, y: 0, width: 500, height: 220 } });
  await browser.close();
})();
