const { open, waitLoaded, SHOTS } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open();
  await page.goto('http://localhost:5681/?page=7&size=50');
  await waitLoaded(page);
  for (const w of [1440, 1366, 1280, 1200, 1100]) {
    await page.setViewportSize({ width: w, height: 700 });
    await page.waitForTimeout(400);
    const info = await page.evaluate(() => { const n = document.querySelector('.ssg-pager'); const groups = [...n.parentElement.children].map((c) => Math.round(c.getBoundingClientRect().width)); return { text: n.innerText.replace(/\n/g, ' '), groups, bar: Math.round(n.parentElement.getBoundingClientRect().width) }; });
    console.log(w, JSON.stringify(info));
    if (w === 1280) await page.screenshot({ path: SHOTS + `20-light-w${w}.png`, clip: { x: 0, y: 600, width: w, height: 100 } });
  }
  await browser.close();
})();
