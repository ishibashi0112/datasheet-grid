// Simulate the contextmenu event Android Chrome fires on long-press (PointerEvent, pointerType touch)
const L = require('./lib');
(async () => {
  for (const [vw, vh] of [[390, 844], [375, 667]]) {
    const { browser, page, logs } = await L.launch({ viewport: { width: vw, height: vh }, touch: true, mobile: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' });
    await L.gotoGrid(page, '/orders?fail=0');
    for (const rk of ['o-2', 'o-9']) {
      const b = await L.cellBox(page, rk, 'customer');
      const x = b.x + 30, y = b.y + 15;
      await page.touchscreen.tap(x, y); // a long press first selects nothing; emulate the browser's contextmenu
      await page.waitForTimeout(400);
      await page.evaluate(([x, y]) => {
        const el = document.elementFromPoint(x, y);
        el.dispatchEvent(new PointerEvent('contextmenu', { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, pointerType: 'touch', button: 0, buttons: 0 }));
      }, [x, y]);
      await page.waitForTimeout(400);
      const mb = await page.locator('[role="menu"]').boundingBox().catch(() => null);
      const sh = await page.evaluate(() => { const m = document.querySelector('[role="menu"]'); return m ? { sh: m.scrollHeight, ch: m.clientHeight, ov: getComputedStyle(m).overflowY, maxH: getComputedStyle(m).maxHeight } : null; });
      const ih = await page.$$eval('[role="menu"] [role="menuitem"]', (els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
      console.log(`${vw}x${vh} ${rk} tap at y=${Math.round(y)} menu`, JSON.stringify(mb), 'fits?', !!mb && mb.y >= 0 && mb.y + mb.height <= vh && mb.x >= 0 && mb.x + mb.width <= vw, JSON.stringify(sh), 'items', ih.length, 'h', ih[0]);
      await page.screenshot({ path: `${L.SHOTS}/s7c-${vw}x${vh}-${rk}.png` });
      await page.keyboard.press('Escape');
      await page.touchscreen.tap(5, 5);
      await page.waitForTimeout(200);
    }
    console.log(logs.filter((l) => !/HMR|Fast Refresh|DevTools/.test(l)).join('\n'));
    await browser.close();
  }
})();
