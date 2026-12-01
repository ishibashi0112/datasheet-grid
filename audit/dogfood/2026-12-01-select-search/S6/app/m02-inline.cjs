// 最小再現: options を描くたびに作ると、再描画の後に開くたびに重い
const { open } = require('./lib.cjs');
const base = process.argv[2] ?? 'http://localhost:5616/mini/';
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
  await page.waitForFunction(() => window.__done != null, null, { timeout: 30000 });
  return Math.round(await page.evaluate(() => window.__done));
}
(async () => {
  for (const c of (process.argv[3] ?? 'inline,stable,inline,stable').split(',')) {
    const { browser, page } = await open(base + '?case=' + c);
    const cell = page.locator(`.ssg-body-row[data-pane=center][data-row-key="1"] [data-ssg-col-key="a"]`).first();
    const res = [];
    for (let i = 0; i < 4; i++) {
      await cell.click(); await page.waitForTimeout(150);
      const a = await timeKey(page, 'F2', "document.querySelector('[role=option]')");
      await page.keyboard.press('Escape'); await page.waitForTimeout(150);
      await cell.click(); await page.waitForTimeout(150);
      const b = await timeKey(page, 'F2', "document.querySelector('[role=option]')");
      await page.keyboard.press('Escape'); await page.waitForTimeout(150);
      await page.click('[data-testid=rerender]'); await page.waitForTimeout(200);
      res.push([a, b]);
    }
    console.log(c, JSON.stringify(res), '(各組 = [再描画の後に開く, 再描画なしでもう一度開く])');
    await browser.close();
  }
})();
