const { open } = require('./common');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const { browser, page } = await open('/', { deviceScaleFactor: 2 });
  for (const off of [0, 5, 10, 18, -5, -20]) {
    await page.evaluate((t) => window.__rd2.grid().setScrollPosition({ top: t }), 55 * 36 - off);
    await sleep(400);
    const r = await page.evaluate(() => {
      const hdr = document.querySelector('[role=columnheader]').getBoundingClientRect().bottom;
      return [...document.querySelectorAll('.ssg-range-decoration')].map((d) => { const b = d.getBoundingClientRect(); const l = d.querySelector('.ssg-range-decoration-label')?.getBoundingClientRect(); return { id: d.dataset.ssgRangeDecoration, frameTop: Math.round(b.top - hdr), label: l ? { top: Math.round(l.top - hdr), h: Math.round(l.height), hiddenPx: Math.max(0, Math.round(hdr - l.top)) } : null }; }).filter((x) => x.id === 'recount-SKU-0056');
    });
    console.log('offset', off, JSON.stringify(r));
    if (off === 5) await page.screenshot({ path: '../shots/deco-toprow-5px.png', clip: { x: 600, y: 180, width: 300, height: 100 } });
  }
  // 表の一番上の行(index 0)に飾り: SKU-0001 は飾りが無いので、動く飾りで確かめる
  await page.evaluate(() => window.__rd2.grid().setScrollPosition({ top: 0 }));
  await page.click('[data-testid=moving]');
  await sleep(500);
  console.log('first row deco:', JSON.stringify(await page.evaluate(() => { const d = document.querySelector('[data-ssg-range-decoration="counter-sato"]'); const hdr = document.querySelector('[role=columnheader]').getBoundingClientRect().bottom; const l = d?.querySelector('.ssg-range-decoration-label')?.getBoundingClientRect(); return d && { frameTop: Math.round(d.getBoundingClientRect().top - hdr), labelTop: l && Math.round(l.top - hdr) }; })));
  await page.screenshot({ path: '../shots/deco-firstrow.png', clip: { x: 88, y: 180, width: 700, height: 120 } });
  await browser.close();
})();
