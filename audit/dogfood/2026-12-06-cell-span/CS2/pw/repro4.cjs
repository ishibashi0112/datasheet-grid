const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:3762' });
  const page = await ctx.newPage();
  await page.goto('http://localhost:3762/repro');
  await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(800);
  const row = (k) => page.evaluate((k) => [...document.querySelectorAll(`[data-row-key="${k}"] [data-ssg-col-key]`)].map((e) => `${e.getAttribute('data-ssg-col-key')}${e.getAttribute('aria-colspan') ? 'x' + e.getAttribute('aria-colspan') : ''}=${e.textContent}`).join(' '), k);
  const box = (rk, ck) => page.evaluate(([rk, ck]) => { const el = document.querySelector(`[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`); const r = el.getBoundingClientRect(); return { x: r.x + 20, y: r.y + 18 }; }, [rk, ck]);
  console.log('before r2:', await row(2), '| r7:', await row(7));
  const m = await box(7, 'a'); await page.mouse.click(m.x + 150, m.y);
  await page.keyboard.press('Control+x'); await page.waitForTimeout(200);
  console.log('clipboard', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  const t = await box(2, 'a'); await page.mouse.click(t.x, t.y);
  await page.keyboard.press('Control+v'); await page.waitForTimeout(300);
  console.log('after  r2:', await row(2), '| r7:', await row(7));
  console.log('changes', JSON.stringify(await page.evaluate(() => window.__reproChanges.map((c) => c.map((r) => `${r.id}:a=${r.a},b=${r.b},c=${r.c}`)))));
  // Delete で横の結合を消す
  await page.reload(); await page.waitForSelector('.ssg-body-cell'); await page.waitForTimeout(600);
  const m2 = await box(7, 'a'); await page.mouse.click(m2.x + 150, m2.y);
  await page.keyboard.press('Delete'); await page.waitForTimeout(300);
  console.log('Delete on merge → r7:', await row(7));
  await browser.close();
})();
