// 検索バーの部品のフォーカスの印(通常 / forced-colors)
const { open, shot } = require('./lib.cjs');
(async () => {
  for (const forced of ['none', 'active']) {
    const { browser, page } = await open({ query: '/?fail=0', forcedColors: forced, dsf: 2 });
    await page.locator('.ssg-body-cell').nth(1).click();
    const hasReplace = await page.evaluate(() => true);
    await page.keyboard.press(process.env.KEY || 'Control+h');
    await page.keyboard.type('申請');
    await page.waitForTimeout(300);
    const out = [];
    for (let i = 0; i < 9; i++) {
      const st = await page.evaluate(() => {
        const a = document.activeElement;
        if (!a?.closest('.ssg-find-bar')) return null;
        const cs = getComputedStyle(a);
        return `${a.getAttribute('aria-label') || a.textContent || a.type}: outline=${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} border=${cs.borderStyle} ${cs.borderWidth} ${cs.borderColor} shadow=${cs.boxShadow} bg=${cs.backgroundColor}`;
      });
      if (!st) break;
      out.push(st);
      if (i === 0) await shot(page, `11-focus-${forced}-input`, { clip: { x: 900, y: 200, width: 400, height: 120 } });
      if (i === 4) await shot(page, `11-focus-${forced}-replace`, { clip: { x: 900, y: 200, width: 400, height: 120 } });
      await page.keyboard.press('Tab');
    }
    console.log(forced + '\n  ' + out.join('\n  '));
    await browser.close();
  }
})();
