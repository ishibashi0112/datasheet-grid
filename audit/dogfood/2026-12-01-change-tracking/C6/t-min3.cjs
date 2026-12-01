// 最小再現: フィルハンドルで埋めた行の getChanges / revertChanges
const { chromium } = require('playwright');
const qs = process.argv[2] || 'rows=5000&cols=200&nulls=1';
const ncol = +(process.argv[3] || 20);
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 800 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5626' });
  const page = await ctx.newPage();
  await page.goto('http://localhost:5626/min.html?' + qs);
  await page.waitForSelector('.ssg-body-cell');
  await page.evaluate((n) => navigator.clipboard.writeText(Array.from({ length: n }, (_, i) => 40 + i).join('\t')), ncol);
  await page.locator('.ssg-body-row[data-row-key="R0"] [data-ssg-col-key="c0"]').first().click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(500);
  const fh = page.locator('.ssg-fill-handle');
  for (let i = 0; i < 40; i++) { const bb = await fh.boundingBox(); if (bb && bb.x < 1300) break; await page.mouse.move(700, 400); await page.mouse.wheel(150, 0); await page.waitForTimeout(80); }
  const b = await fh.boundingBox();
  const t0 = Date.now();
  await page.mouse.dblclick(b.x + 4, b.y + 4);
  await page.waitForFunction(() => /5000 行/.test(document.querySelector('.ssg-bar-chip--unsaved')?.textContent ?? ''), null, { timeout: 60000 });
  console.log('fill wall ms', Date.now() - t0, await page.textContent('.ssg-bar-chip--unsaved'));
  await page.waitForTimeout(800);
  const r = [];
  for (let i = 0; i < 3; i++) { await page.click('#gc'); await page.waitForTimeout(300); r.push(await page.textContent('#log')); }
  await page.click('#rv'); await page.waitForTimeout(500); r.push(await page.textContent('#log'));
  console.log(qs, r.join(' / '));
  await browser.close();
})();
