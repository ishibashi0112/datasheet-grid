const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 700 } });
  const run = async (qs, btn) => {
    await page.goto('http://localhost:5626/min.html?' + qs);
    await page.waitForSelector('.ssg-body-cell');
    const s0 = Date.now(); await page.click(btn); await page.waitForTimeout(200); const tBtn = Date.now() - s0; await page.waitForTimeout(1300);
    const r = [];
    for (let i = 0; i < 3; i++) { await page.click('#gc'); await page.waitForTimeout(300); r.push(await page.textContent('#log')); }
    const sum = await page.textContent('.ssg-bar-chip--unsaved').catch(() => null);
    await page.click('#rv'); await page.waitForTimeout(500); r.push(await page.textContent('#log'));
    console.log(qs, btn, sum, r.join(' / '));
  };
  await run('rows=5000&cols=200', '#rw20');
  await run('rows=5000&cols=200', '#rw20s');
  await run('rows=5000&cols=200&nulls=1', '#rw20');
  await run('rows=5000&cols=30', '#rw20s');
  await browser.close();
})();
