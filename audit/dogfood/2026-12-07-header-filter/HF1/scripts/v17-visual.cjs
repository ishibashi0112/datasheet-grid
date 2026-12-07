const L = require('./lib.cjs');
(async () => {
  for (const scheme of ['dark', 'light']) {
    const { browser, page, logs } = await L.open({ dpr: 2, viewport: { width: 1300, height: 700 }, init: `localStorage.setItem('mantine-color-scheme-value', '${scheme}')`, query: '?motion=off' });
    // 狭い列
    await page.evaluate(() => window.__grid.applyState({ columnWidths: { price: 64, stock: 56, arrival: 70, category: 60, code: 70 } }));
    await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { category: { kind: 'set', mode: 'include', values: ['締結部品', '軸受'] }, stock: { kind: 'number', raw: '10 〜 20', parsed: { mode: 'range', min: 10, max: 20 } } } } }));
    await L.settle(page, 400);
    await L.input(page, 'price').click();
    await page.keyboard.type('12x');
    await L.settle(page, 500);
    await page.screenshot({ path: `../shots/v17-${scheme}-narrow.png`, clip: { x: 0, y: 120, width: 900, height: 280 } });
    // 縦に流す
    await page.mouse.move(600, 500);
    await page.mouse.wheel(0, 2000);
    await page.waitForTimeout(400);
    await page.screenshot({ path: `../shots/v17-${scheme}-vscroll.png`, clip: { x: 0, y: 120, width: 900, height: 300 } });
    console.log(scheme, logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
    await browser.close();
  }
})();
