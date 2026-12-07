const { open, counts, filters, filterInput, activeCell } = require('../pw/lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  const fe = () => page.evaluate(() => { const a = document.activeElement; return `${a?.tagName}.${a?.className?.split(' ')[0]} ${a?.getAttribute('aria-label') ?? ''}`; });
  const toggle = () => page.locator('header button').filter({ hasText: /表を(隠す|出す)/ }).click();
  const tryUp = async (label) => {
    const hb = await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="count"]').boundingBox();
    await page.mouse.click(hb.x + 30, hb.y + hb.height + 15);
    await page.waitForTimeout(150);
    const a1 = await fe(); const ac = await activeCell(page);
    await page.keyboard.press('ArrowUp');
    await page.waitForTimeout(200);
    out.push(`${label}: click→ ${a1} active=${JSON.stringify(ac)} / ↑→ ${await fe()}`);
  };
  await tryUp('最初');
  await toggle(); await page.waitForTimeout(300); await toggle(); await page.waitForTimeout(800);
  await tryUp('出し入れの後');
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.type('鈴木');
  await page.waitForTimeout(500);
  await tryUp('出し入れ → 担当に打った後');
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]')).map((l) => l.split('\n')[0].slice(0, 300)).join('\n'));
  await browser.close();
})();
