const L = require('./lib.cjs');
(async () => {
  for (const [label, url, key] of [['1.11.0 Ctrl+F', 'http://localhost:5663/v1110/index.html?rows=2000', 'Control+f'], ['候補 Ctrl+F', 'http://localhost:5663/?rows=2000', 'Control+f'], ['候補 Ctrl+H', 'http://localhost:5663/?rows=2000', 'Control+h']]) {
    const { browser, page, logs } = await L.open(url);
    await page.locator('[data-row-key="5"] [data-ssg-col-key="name"]').first().click();
    await page.keyboard.press(key);
    await page.keyboard.type('新規'); await page.waitForTimeout(500);
    const r = await page.evaluate(() => {
      const bar = document.querySelector('.ssg-find-bar').getBoundingClientRect();
      const res = [];
      for (const m of document.querySelectorAll('.ssg-find-mark')) { const c = m.getBoundingClientRect(); const ov = !(c.right < bar.left || c.left > bar.right || c.bottom < bar.top || c.top > bar.bottom); if (ov) res.push(m.closest('[data-row-key]')?.getAttribute('data-row-key')); }
      const cur = document.querySelector('.ssg-find-mark--current')?.getBoundingClientRect();
      return { barH: Math.round(bar.height), barW: Math.round(bar.width), curHidden: cur ? !(cur.right < bar.left || cur.left > bar.right || cur.bottom < bar.top || cur.top > bar.bottom) : null, hiddenHitsRows: res };
    });
    console.log(label, JSON.stringify(r));
    const errs = logs.filter((l) => !/vite|DevTools/.test(l)); if (errs.length) console.log(errs.join('\n'));
    await browser.close();
  }
})();
