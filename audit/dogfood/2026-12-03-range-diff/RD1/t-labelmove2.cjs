const { launch, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch();
  await page.evaluate(() => { window.__app.setPresenceOn(false); window.__app.setMotion('off'); });
  for (const st of [0, 300, 400, 1200, 5000]) {
    await page.evaluate((st) => { document.querySelector('.ssg-scroll-container').scrollTop = st; }, st);
    await sleep(600);
    const r = await page.evaluate(() => [...document.querySelectorAll('[data-ssg-range-decoration="approval"],[data-ssg-range-decoration="review"]')].map((f) => { const b = f.getBoundingClientRect(); const pane = f.parentElement.querySelector(':scope > .ssg-body-row')?.dataset.pane; return `${f.dataset.ssgRangeDecoration}/${pane}:${Math.round(b.top)}-${Math.round(b.bottom)}${f.querySelector('.ssg-range-decoration-label') ? '★' : ''}`; }).join(' '));
    console.log('scrollTop', st, r);
    if (st === 400) await page.screenshot({ path: 'shots/labelmove-400.png' });
  }
  await browser.close();
})();
