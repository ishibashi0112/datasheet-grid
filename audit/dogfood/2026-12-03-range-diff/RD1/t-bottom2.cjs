const { launch, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch({ scale: 3 });
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('off'); });
  const keys = await page.evaluate(() => window.__app.rows().map((r) => r.code));
  await page.evaluate((k) => { window.__app.placePresence('u-takahashi', k[599], 'q1'); window.__app.placePresence('u-sato', k[598], 'q3'); }, keys);
  await page.evaluate(() => { const s = document.querySelector('.ssg-scroll-container'); s.scrollTop = s.scrollHeight; });
  await sleep(600);
  await page.screenshot({ path: 'shots/bottom-03-zoom.png', clip: { x: 480, y: 735, width: 360, height: 100 } });
  const r = await page.evaluate(() => {
    const f = document.querySelector('[data-ssg-range-decoration="user-u-takahashi"]');
    const fr = f.getBoundingClientRect();
    const pts = [];
    for (const y of [fr.bottom - 1.5, fr.bottom - 0.5]) { const el = document.elementFromPoint(fr.left + 20, y); pts.push(`${y.toFixed(1)}:${el.className}`); }
    const cell = document.querySelector('.ssg-body-row[data-row-key="L95-5690"] [data-ssg-col-key="q1"]').getBoundingClientRect();
    const total = document.querySelector('.ssg-total-row').getBoundingClientRect();
    return { frame: [fr.top, fr.bottom], cell: [cell.top, cell.bottom], total: [total.top, total.bottom], pts, scroller: (() => { const s = document.querySelector('.ssg-scroll-container'); return [s.scrollTop, s.scrollHeight, s.clientHeight]; })() };
  });
  console.log(JSON.stringify(r));
  await browser.close();
})();
