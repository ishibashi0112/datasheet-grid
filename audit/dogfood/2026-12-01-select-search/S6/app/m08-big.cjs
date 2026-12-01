const { open } = require('./lib.cjs');
const base = process.argv[2]; const tag = process.argv[3];
async function timeKey(page, key, cond) {
  await page.evaluate((cond) => {
    window.__done = null; window.__t0 = null;
    const onKey = () => { window.__t0 = performance.now(); window.removeEventListener('keydown', onKey, true); };
    window.addEventListener('keydown', onKey, true);
    const check = new Function('return (' + cond + ')');
    const tick = () => { if (window.__t0 != null && check()) { requestAnimationFrame(() => requestAnimationFrame(() => { window.__done = performance.now() - window.__t0; })); return; } setTimeout(tick, 1); };
    tick();
  }, cond);
  await page.keyboard.press(key);
  await page.waitForFunction(() => window.__done != null, null, { timeout: 60000 });
  return Math.round(await page.evaluate(() => window.__done));
}
(async () => {
  const { browser, page } = await open(base + '?case=big');
  const cell = page.locator(`.ssg-body-row[data-pane=center][data-row-key="1"] [data-ssg-col-key="a"]`).first();
  const res = [];
  for (let i = 0; i < 3; i++) {
    await cell.click(); await page.waitForTimeout(200);
    res.push(await timeKey(page, 'F2', "document.querySelector('[role=option]')"));
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  }
  console.log(tag, 'non-search select 50,000 open F2 ms', JSON.stringify(res));
  await browser.close();
})();
