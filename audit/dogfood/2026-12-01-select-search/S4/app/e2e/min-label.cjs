const { chromium } = require('playwright');
(async () => {
  for (const vp of [{ width: 900, height: 600 }, { width: 390, height: 700, isMobile: true, hasTouch: true }]) {
    const browser = await chromium.launch();
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1, isMobile: !!vp.isMobile, hasTouch: !!vp.hasTouch });
    const page = await ctx.newPage();
    const logs = []; page.on('console', m => logs.push(m.text())); page.on('pageerror', e => logs.push('ERR ' + e.message));
    await page.goto('http://127.0.0.1:5614/min-label.html');
    await page.waitForSelector('[role=grid]');
    for (const col of ['a', 'b']) {
      const cell = page.locator(`[data-row-key="2"] [data-ssg-col-key="${col}"]`).first();
      const b = await cell.boundingBox();
      if (!b || b.x > vp.width - 20) continue;
      await page.mouse.click(b.x + 10, b.y + b.height / 2);
      await page.keyboard.type('P-0', { delay: 20 });
      await page.waitForTimeout(300);
      const m = await page.evaluate(() => ({ popW: document.querySelector('.ssg-select-editor-popover').getBoundingClientRect().width, rows: [...document.querySelectorAll('[role=option]')].slice(0, 4).map(o => { const l = o.querySelector('.ssg-select-editor-option-label'); const d = o.querySelector('.ssg-select-editor-option-description'); return `${l.textContent}: ${l.clientWidth}/${l.scrollWidth}${l.scrollWidth > l.clientWidth ? ' 省略' : ''} | ${d.textContent}: ${d.clientWidth}/${d.scrollWidth}`; }) }));
      console.log(`vp ${vp.width} col ${col}`, JSON.stringify(m, null, 1));
      const pb = await page.locator('.ssg-select-editor-popover').boundingBox();
      await page.screenshot({ path: `../../shots/20-min-label-${vp.width}-${col}.png`, clip: { x: Math.max(0, pb.x - 5), y: pb.y - 40, width: Math.min(pb.width + 10, vp.width), height: 170 } });
      await page.keyboard.press('Escape');
    }
    if (logs.length) console.log(logs.join('\n'));
    await browser.close();
  }
})();
