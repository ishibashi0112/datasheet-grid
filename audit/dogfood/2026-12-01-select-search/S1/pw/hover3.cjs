const { chromium } = require('playwright');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 }, deviceScaleFactor: 1 });
  if (process.env.STATIC) await require('./serveStatic.cjs').serveStatic(ctx, 'http://static.test', process.env.STATIC);
  const page = await ctx.newPage();
  await page.goto(process.env.RBASE || 'http://localhost:5611/repro/index.html');
  await page.waitForSelector('.ssg-root');
  const idx = () => page.evaluate(() => { const c = document.querySelector('[role="combobox"], .ssg-cell-editor [aria-activedescendant]') ; const id = c?.getAttribute('aria-activedescendant'); const el = id && document.getElementById(id); return el ? el.textContent.slice(0, 13) : (document.querySelector('[aria-selected="true"][role="option"]')?.textContent.slice(0, 13) ?? null); });
  for (const k of ['a', 'b']) {
    const b = await page.locator(`.ssg-body-row[data-row-index="1"] [data-ssg-col-key="${k}"]`).first().boundingBox();
    await page.mouse.dblclick(b.x + 30, b.y + 10);
    await sleep(200);
    const lb = await page.locator('.ssg-select-editor-popover').boundingBox();
    await page.mouse.move(lb.x + 50, lb.y + 30);
    await sleep(100);
    const seq = [await idx()];
    for (let i = 0; i < 3; i++) { await page.keyboard.press('PageDown'); await sleep(150); seq.push(await idx()); }
    console.log(process.env.TAG || 'cand', k, seq.join(' → '));
    await page.keyboard.press('Escape');
    await page.mouse.move(900, 650);
  }
  await browser.close();
})();
