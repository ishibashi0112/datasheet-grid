const { open, waitLoaded, SHOTS } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.goto('http://localhost:5681/?page=7&size=50');
  await page.waitForSelector('.ssg-root');
  await page.getByRole('button', { name: 'ダーク' }).click();
  await page.waitForTimeout(300);
  await page.screenshot({ path: SHOTS + '16-dark-skeleton.png' });
  await waitLoaded(page);
  await page.screenshot({ path: SHOTS + '17-dark-loaded.png' });
  await page.evaluate(() => { window.__pg1.testKnobs.fetchDelay = 4000; void window.__pg1.reload(); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: SHOTS + '18-dark-reloading.png' });
  await waitLoaded(page);
  for (const w of [1024, 800, 640, 480, 375]) {
    await page.setViewportSize({ width: w, height: 700 });
    await page.waitForTimeout(400);
    const info = await page.evaluate(() => { const n = document.querySelector('.ssg-pager'); const r = n.getBoundingClientRect(); const bar = n.parentElement.getBoundingClientRect(); return { cls: n.className, text: n.innerText.replace(/\n/g, ' '), pager: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], bar: [Math.round(bar.x), Math.round(bar.y), Math.round(bar.width), Math.round(bar.height)], overflow: document.documentElement.scrollWidth > innerWidth }; });
    console.log(w, JSON.stringify(info));
    await page.screenshot({ path: SHOTS + `19-dark-w${w}.png`, clip: { x: 0, y: 560, width: w, height: 140 } });
  }
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
