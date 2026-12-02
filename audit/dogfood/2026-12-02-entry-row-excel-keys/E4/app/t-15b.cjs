const { chromium } = require('playwright');
(async () => {
  for (const q of ['', '?ime']) {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.goto('http://localhost:5644/min/lasttab.html' + q);
    await page.waitForSelector('.ssg-body-row');
    const k = page.keyboard;
    const info = async (l) => {
      const r = await page.evaluate(() => {
        const out = {};
        for (const el of document.querySelectorAll('[aria-activedescendant]')) {
          const id = el.getAttribute('aria-activedescendant');
          const c = id ? document.getElementById(id) : null;
          out[el.className.slice(0, 20)] = { id, found: !!c, rowindex: c?.closest('[role=row]')?.getAttribute('aria-rowindex'), text: c?.textContent?.slice(0, 30), role: c?.getAttribute('role') };
        }
        const a = document.activeElement;
        return { out, focus: a.className.slice(0, 30), act: window.__g().getActiveCell() };
      });
      console.log(q || '(no ime)', l.padEnd(18), JSON.stringify(r));
    };
    await page.click('.ssg-body-row:not([data-ssg-new-row]) .ssg-body-cell >> nth=0');
    await info('data row');
    await k.press('ArrowDown');
    await info('new row empty');
    await k.type('x'); await k.press('Tab');
    await info('new row draft');
    await browser.close();
  }
})();
