const L = require('./lib.cjs');
(async () => {
  for (const mode of ['mobile', 'desktop']) {
    await L.resetServer();
    const mobile = mode === 'mobile';
    const { browser, page } = await L.open('/stage1', mobile ? { mobile: true, viewport: { width: 390, height: 844 } } : {});
    if (mobile) await page.tap('[data-testid="btn-find"]');
    else { await (await L.cellLocator(page, 'INQ-00001', 'subject')).click(); await page.keyboard.press('Control+f'); }
    await page.waitForSelector(L.F.query);
    await page.keyboard.type(mobile ? 'Kyoto Craft Works' : 'Kyoto');
    await L.waitCount(page);
    const results = [];
    const measure = async (label) => {
      const r = await page.evaluate(() => {
        const bar = document.querySelector('.ssg-find-bar').getBoundingClientRect();
        const mark = document.querySelector('.ssg-find-mark--current');
        if (!mark) return { none: true };
        const cell = mark.closest('.ssg-body-cell');
        const m = cell.getBoundingClientRect();
        const ix = Math.max(0, Math.min(bar.right, m.right) - Math.max(bar.left, m.left));
        const iy = Math.max(0, Math.min(bar.bottom, m.bottom) - Math.max(bar.top, m.top));
        const rowKey = cell.closest('[data-row-key]').getAttribute('data-row-key');
        return { rowKey, covered: Math.round((ix * iy) / (m.width * m.height) * 100) + '%', count: document.querySelector('.ssg-find-bar-count').textContent };
      });
      results.push(label + ' ' + JSON.stringify(r));
    };
    await measure('initial');
    for (let i = 0; i < 6; i++) { await page.keyboard.press(mobile ? 'Enter' : 'Enter'); await page.waitForTimeout(250); await measure('next' + i); }
    // go to last via Shift+Enter from first (wrap)
    await page.fill(L.F.query, ''); await page.keyboard.type(mobile ? 'Kyoto Craft Works' : 'Kyoto'); await L.waitCount(page);
    await page.keyboard.press('Shift+Enter'); await page.waitForTimeout(400); await measure('wrap-to-last');
    for (let i = 0; i < 6; i++) { await page.keyboard.press('Shift+Enter'); await page.waitForTimeout(250); await measure('prev' + i); }
    console.log(mode, '\n ' + results.join('\n '));
    await L.shot(page, `overlap-stage1-${mode}.png`);
    await browser.close();
  }
})();
