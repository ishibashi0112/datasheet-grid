const { open, active, rowsLen, focusInfo, SHOTS } = require('./t-common.cjs');
(async () => {
  for (const q of ['', 'min/lasttab.html', 'min/lasttab.html?ime']) {
    const { browser, page } = await open({ query: q });
    const k = page.keyboard;
    const info = async (l) => {
      const r = await page.evaluate(() => {
        const out = {};
        for (const el of document.querySelectorAll('[aria-activedescendant]')) {
          const id = el.getAttribute('aria-activedescendant');
          const c = id ? document.getElementById(id) : null;
          out[el.className.slice(0, 30)] = { id, found: !!c, rowindex: c?.closest('[role=row]')?.getAttribute('aria-rowindex'), text: c?.textContent?.slice(0, 30), desc: c?.getAttribute('aria-description') };
        }
        const a = document.activeElement;
        return { out, focus: a.className.slice(0, 30), focusAD: a.getAttribute('aria-activedescendant'), focusRole: a.getAttribute('role'), focusLabel: a.getAttribute('aria-label') };
      });
      console.log(q || 'app', l.padEnd(18), JSON.stringify(await active(page)), JSON.stringify(r));
    };
    // 最後のデータ行 → 入力行
    if (q) {
      await page.click('.ssg-body-row:not([data-ssg-new-row]) .ssg-body-cell >> nth=0');
    } else {
      for (let n = 0; n < 7; n++) await k.press('Tab');
      await k.press('ArrowDown'); await k.press('Control+End'); await k.press('Home');
    }
    await info('last data row');
    await k.press('ArrowDown');
    await info('new row (empty)');
    await k.type('a'); await k.press('Escape'); // 下書きにはしない
    await k.press('ArrowRight');
    await info('new row col2');
    await browser.close();
  }
})();
