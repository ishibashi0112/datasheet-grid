// 最小再現: 幅の広い行(200 列)へ 5,000 行 × 20 列を貼る / フィルハンドルで埋める時間(長いタスクの合計)
const { chromium } = require('playwright');
const base = process.argv[2], qs = process.argv[3] || '', mode = process.argv[4] || 'paste';
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1400, height: 800 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:5626' });
  const page = await ctx.newPage();
  await page.goto(base + '?' + qs);
  await page.waitForSelector('.ssg-body-cell');
  await page.evaluate(() => { window.__lt = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(e.duration); }).observe({ type: 'longtask' }); });
  if (mode === 'paste') {
    await page.evaluate(() => navigator.clipboard.writeText(Array.from({ length: 5000 }, (_, r) => Array.from({ length: 20 }, (_, i) => 500 + i + r).join('\t')).join('\n')));
    await page.locator('.ssg-body-row[data-row-key="R0"] [data-ssg-col-key="c0"]').first().click();
    await page.waitForTimeout(300);
    await page.evaluate(() => { window.__lt = []; });
    await page.keyboard.press('Control+v');
  } else {
    await page.evaluate(() => navigator.clipboard.writeText(Array.from({ length: 20 }, (_, i) => 40 + i).join('\t')));
    await page.locator('.ssg-body-row[data-row-key="R0"] [data-ssg-col-key="c0"]').first().click();
    await page.keyboard.press('Control+v');
    await page.waitForTimeout(800);
    const fh = page.locator('.ssg-fill-handle');
    for (let i = 0; i < 40; i++) { const bb = await fh.boundingBox(); if (bb && bb.x < 1300) break; await page.mouse.move(700, 400); await page.mouse.wheel(150, 0); await page.waitForTimeout(80); }
    await page.waitForTimeout(500);
    const b = await fh.boundingBox();
    await page.evaluate(() => { window.__lt = []; });
    await page.mouse.dblclick(b.x + 4, b.y + 4);
  }
  await page.waitForTimeout(4000);
  const lt = await page.evaluate(() => window.__lt.map(Math.round));
  const v = await page.locator('.ssg-body-row[data-row-key="R3"] [data-ssg-col-key="c5"]').first().textContent().catch(() => '?');
  console.log(base, qs, mode, 'longtasks', JSON.stringify(lt), 'R3.c5 =', v);
  await browser.close();
})();
