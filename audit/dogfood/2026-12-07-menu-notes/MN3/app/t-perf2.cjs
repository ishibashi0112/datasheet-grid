const { open, cellBox } = require('./lib.cjs');
(async () => {
  const q = process.argv[2] || '';
  const { browser, page } = await open('rows=200000&failRate=0' + (q ? '&' + q : ''), { settle: 2500 });
  const out = [];
  for (let i = 0; i < 4; i++) {
    const rk = await page.evaluate((i) => window.__mn3.grid().getRowKey(i + 3), i);
    const b = await cellBox(page, rk, 'memo');
    await page.evaluate(() => {
      window.__t = new Promise((resolve) => {
        document.addEventListener('contextmenu', () => {
          const t0 = performance.now();
          const tick = () => (document.querySelector('[role=menu]') ? requestAnimationFrame(() => resolve(performance.now() - t0)) : setTimeout(tick, 1));
          tick();
        }, { capture: true, once: true });
      });
    });
    await page.mouse.click(b.x + 30, b.y + 10, { button: 'right' });
    const tm = await page.evaluate(() => window.__t);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    await page.mouse.click(b.x + 30, b.y + 10);
    await page.evaluate(() => {
      window.__t2 = new Promise((resolve) => {
        document.addEventListener('keydown', () => {
          const t0 = performance.now();
          const tick = () => (document.querySelector('[role=dialog] textarea') ? requestAnimationFrame(() => resolve(performance.now() - t0)) : setTimeout(tick, 1));
          tick();
        }, { capture: true, once: true });
      });
    });
    await page.keyboard.press('Shift+F2');
    const tn = await page.evaluate(() => window.__t2);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
    out.push(`menu ${tm.toFixed(0)}ms / note ${tn.toFixed(0)}ms`);
  }
  console.log(q || 'plain', out.join(' | '));
  await browser.close();
})();
