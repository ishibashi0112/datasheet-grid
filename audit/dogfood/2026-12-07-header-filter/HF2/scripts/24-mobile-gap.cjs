const { open, field } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('/orders', { viewport: { width: 390, height: 844 }, touch: true, mobile: true, dpr: 1 });
  await page.click('[data-testid=clear]');
  await page.waitForTimeout(500);
  const b = await field(page, 'customer').locator('input').boundingBox();
  await page.touchscreen.tap(b.x + 20, b.y + b.height / 2);
  await page.keyboard.type('sato');
  for (const t of [700, 1500, 3000]) {
    await page.waitForTimeout(t === 700 ? 700 : t === 1500 ? 800 : 1500);
    const info = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.ssg-body-row')];
      const body = document.querySelector('.ssg-body, .ssg-scroll, [role=grid]');
      return { n: rows.length, keys: rows.slice(0, 40).map((r) => r.getAttribute('data-row-key')).join(','), counts: window.__hf2.grid.getRowCounts().shown };
    });
    console.log(t, JSON.stringify(info));
    await page.screenshot({ path: `shots/24-mobile-${t}.png` });
  }
  await browser.close();
})();
