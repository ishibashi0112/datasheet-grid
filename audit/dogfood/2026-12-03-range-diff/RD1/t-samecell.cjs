const { launch, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch({ scale: 2 });
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('off'); });
  await page.evaluate(() => { window.__app.placePresence('u-sato', 'S10-5120', 'q1'); window.__app.placePresence('u-suzuki', 'S10-5120', 'q1'); window.__app.placePresence('u-takahashi', 'S10-5130', 'q1'); });
  await sleep(400);
  const r = await page.evaluate(() => [...document.querySelectorAll('.ssg-range-decoration-label')].map((l) => { const b = l.getBoundingClientRect(); return `${l.textContent}@${Math.round(b.left)},${Math.round(b.top)}-${Math.round(b.right)}`; }));
  console.log(r.join(' '));
  await page.screenshot({ path: 'shots/samecell.png', clip: { x: 330, y: 250, width: 400, height: 140 } });
  await browser.close();
})();
