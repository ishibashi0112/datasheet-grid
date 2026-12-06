const { open, pt, state } = require('./lib.cjs');
(async () => {
  process.env.X = 1;
  const { chromium } = require('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
  await page.goto('http://localhost:5761/?nospan=1');
  await page.waitForFunction(() => window.__rows && window.__rows().length > 0 && !document.querySelector('.ssg-root--loading'));
  const p = await pt(page, 5, 'name');
  await page.mouse.click(p.x, p.y);
  for (const k of ['Shift+ArrowLeft', 'Shift+ArrowDown', 'Shift+ArrowDown']) {
    await page.keyboard.press(k); await page.waitForTimeout(100);
    const s = await state(page); console.log(k, JSON.stringify(s.active), JSON.stringify(s.sel.range));
  }
  await browser.close();
})();
