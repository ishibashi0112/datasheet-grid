const { open, waitLoaded, SHOTS } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open({ dsf: 2 });
  await page.goto('http://localhost:5681/?page=2&size=50');
  await waitLoaded(page);
  await page.screenshot({ path: SHOTS + '15a-normal-crop.png', clip: { x: 0, y: 90, width: 700, height: 200 } });
  await page.evaluate(() => { window.__pg1.testKnobs.fetchDelay = 4000; void window.__pg1.reload(); });
  await page.waitForTimeout(500);
  const v = await page.evaluate(() => [...document.querySelectorAll('.ssg-refetch-veil, .ssg-refetch-bar')].map((e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return `${e.className} ${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)} op=${cs.opacity} bg=${cs.backgroundColor} z=${cs.zIndex} parent=${e.parentElement.className.slice(0, 40)}`; }));
  console.log(v.join('\n'));
  await page.screenshot({ path: SHOTS + '15b-loading-crop.png', clip: { x: 0, y: 90, width: 700, height: 200 } });
  await browser.close();
})();
