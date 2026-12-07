const L = require('./lib.cjs');
(async () => {
  for (const scheme of ['light', 'dark']) {
    const { browser, page, logs } = await L.open({ query: '?motion=off', dpr: 2, viewport: { width: 1300, height: 700 }, init: `localStorage.setItem('mantine-color-scheme-value', '${scheme}')` });
    await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: {
      price: { kind: 'numberSet', condition: { mode: 'comparison', operator: '<', value: 100 }, set: null, second: { join: 'or', condition: { mode: 'comparison', operator: '>', value: 800 } } },
      status: { kind: 'select', value: '欠品' },
      supplier: { kind: 'custom', value: 'やまだ' },
      category: { kind: 'set', mode: 'include', values: ['締結部品', '軸受', 'ばね'] },
    } } }));
    await page.waitForTimeout(300);
    await L.input(page, 'stock').click();
    await page.keyboard.type('abc');
    await page.waitForTimeout(500);
    await L.input(page, 'arrival').click();
    await page.keyboard.type('>=12/1');
    await page.waitForTimeout(500);
    await L.input(page, 'name').click();
    await page.keyboard.type('ボルト');
    await page.waitForTimeout(600);
    await page.screenshot({ path: `../shots/19-${scheme}.png`, clip: { x: 0, y: 120, width: 1300, height: 280 } });
    // 読めない式のツールチップ
    await L.input(page, 'stock').hover();
    await page.waitForTimeout(800);
    await page.screenshot({ path: `../shots/19-${scheme}-invalid-tip.png`, clip: { x: 300, y: 120, width: 700, height: 280 } });
    console.log(scheme, 'html color-scheme', await page.evaluate(() => document.documentElement.getAttribute('data-mantine-color-scheme')), 'root class', await page.evaluate(() => document.querySelector('.ssg-root')?.className));
    console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
    await browser.close();
  }
})();
