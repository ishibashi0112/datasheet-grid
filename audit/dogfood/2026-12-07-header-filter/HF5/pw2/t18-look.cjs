// 見た目: 同じ状態を作って列見出しと欄の段を撮る(ライト / ダーク、DSF 2)
const { open, filterInput } = require('../pw/lib.cjs');
const which = process.env.BASE?.includes('5785') ? 'react' : 'solid';
(async () => {
  for (const scheme of ['light', 'dark']) {
    const { browser, page, logs } = await open('', { dsf: 2, colorScheme: scheme });
    await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: {
      sales: { kind: 'numberSet', condition: { mode: 'comparison', operator: '<', value: 300000 }, set: null, second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 1900000 } } },
      shop: { kind: 'set', values: ['渋谷店', '新宿店'] },
      date: { kind: 'dateSet', condition: { mode: 'preset', preset: 'thisMonth' }, set: null },
    } } }));
    await page.waitForTimeout(400);
    await (await filterInput(page, 'staff')).click();
    await page.keyboard.type('佐藤');
    await page.keyboard.press('Enter');
    await (await filterInput(page, 'count')).click();
    await page.keyboard.type('1..');
    await page.keyboard.press('Enter');
    await (await filterInput(page, 'priority')).click();
    await page.keyboard.type('abc');
    await page.waitForTimeout(500);
    await page.mouse.move(5, 790);
    await page.waitForTimeout(300);
    await page.screenshot({ path: `/tmp/dogfood-hf/HF5/shots/t18-${which}-${scheme}.png`, clip: { x: 14, y: 95, width: 1252, height: 200 } });
    // 右へ流した所(売上の要約)
    await page.evaluate(() => { const sc = document.querySelector('.ssg-scroll-container'); sc.scrollLeft = sc.scrollWidth; });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `/tmp/dogfood-hf/HF5/shots/t18-${which}-${scheme}-right.png`, clip: { x: 14, y: 95, width: 1252, height: 200 } });
    console.log(scheme, logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).map((l) => l.split('\n')[0].slice(0, 200)).join('\n'));
    await browser.close();
  }
})();
