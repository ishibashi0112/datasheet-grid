const { launch, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch();
  await page.evaluate(() => { window.__app.setPresenceOn(false); window.__app.setMotion('off'); });
  for (const st of [0, 400, 1200, 5000, 12000]) {
    await page.evaluate((st) => { document.querySelector('.ssg-scroll-container').scrollTop = st; }, st);
    await sleep(500);
    const r = await page.evaluate(() => {
      const hb = Math.max(...[...document.querySelectorAll('[role="columnheader"]')].map((h) => h.getBoundingClientRect().bottom));
      const frames = [...document.querySelectorAll('[data-ssg-range-decoration="approval"]')].map((f) => ({ top: Math.round(f.getBoundingClientRect().top), hasLabel: !!f.querySelector('.ssg-range-decoration-label'), visible: f.getBoundingClientRect().bottom > hb && f.getBoundingClientRect().top < 816 }));
      return { hb: Math.round(hb), frames: frames.filter((f) => f.visible).map((f) => `${f.top}${f.hasLabel ? '★' : ''}`).join(' '), labelsTotal: document.querySelectorAll('[data-ssg-range-decoration="approval"] .ssg-range-decoration-label').length };
    });
    console.log('scrollTop', st, JSON.stringify(r));
  }
  await browser.close();
})();
