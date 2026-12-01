const { open, cell } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
(async () => {
  for (const track of ['1', '0']) {
    const { browser, page } = await open(BASE + `?auto=0&group=0&track=${track}`);
    const ev = (fn, a) => page.evaluate(fn, a);
    await ev(() => window.__c2.grid().applyRows((p) => p.map((r, i) => (i % 3 === 0 ? { ...r, countQty: 1 } : r))));
    await page.waitForTimeout(300);
    await ev(() => { window.__ev = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__ev.push(e.name + ':' + Math.round(e.duration)); }).observe({ type: 'event', buffered: false, durationThreshold: 16 }); });
    const c = await cell(page, 'TK1-P010003', 'countQty');
    await page.locator('.ssg-header-cell', { hasText: '実棚数' }).first().click();
    await page.waitForTimeout(300);
    const sel = await ev(() => JSON.stringify(window.__c2.grid().getSelection()));
    console.log('sel', sel);
    const res = [];
    for (let i = 0; i < 3; i++) {
      await ev(() => { window.__ev = []; });
      await c.click({ button: 'right' });
      await page.waitForTimeout(400);
      res.push((await ev(() => window.__ev.join(','))) || '<16');
      const items = await ev(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map(e => e.textContent).join('|'));
      if (i === 0) console.log('items', items);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(200);
    }
    console.log('track', track, 'right-click on column selection:', res.join(' / '));
    await browser.close();
  }
})();
