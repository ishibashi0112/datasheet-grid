const { open } = require('./common');
(async () => {
  for (const touch of [false, true]) {
    const { browser, page } = await open('/', touch ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 390, height: 844 } });
    const r = await page.evaluate(() => {
      const probe = (btn) => {
        const b = btn.getBoundingClientRect();
        const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
        const ext = { up: 0, down: 0, left: 0, right: 0 };
        for (const [k, dx, dy] of [['up', 0, -1], ['down', 0, 1], ['left', -1, 0], ['right', 1, 0]]) {
          for (let d = 1; d < 40; d++) { const e = document.elementFromPoint(cx + dx * d, cy + dy * d); if (!(e === btn || btn.contains(e))) { ext[k] = d - 1; break; } }
        }
        return `${Math.round(ext.left + ext.right + 1)}x${Math.round(ext.up + ext.down + 1)}`;
      };
      const nav = [...document.querySelectorAll('.ssg-bar-diff-nav-btn')].map(probe);
      const menu = probe(document.querySelector('button[aria-label^="Column menu for SKU"]'));
      return { nav, menu };
    });
    console.log(touch ? 'TOUCH' : 'MOUSE', JSON.stringify(r));
    await browser.close();
  }
})();
