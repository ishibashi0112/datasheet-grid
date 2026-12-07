const { open } = require('../pw/lib.cjs');
(async () => {
  const { browser, page } = await open(process.argv[2] || '');
  const h = page.locator('.ssg-header-cell[data-ssg-col-key="count"]:not(.ssg-header-filter-cell)').first();
  const hb = await h.boundingBox();
  for (const [label, x] of [['右寄せの余白', 20], ['題名の上', hb.width - 20]]) {
    await page.evaluate(() => window.__grid.applyState({ sort: [] }));
    await page.keyboard.down('Shift'); await page.mouse.click(hb.x + x, hb.y + hb.height / 2); await page.keyboard.up('Shift');
    await page.waitForTimeout(400);
    const el = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return e.tagName + '.' + e.className; }, [hb.x + x, hb.y + hb.height / 2]);
    console.log(`${label}(${el}): sort=${JSON.stringify(await page.evaluate(() => window.__grid.getState().sort))} sel=${JSON.stringify(await page.evaluate(() => window.__grid.getState().selection ?? null))?.slice(0, 80)}`);
  }
  await browser.close();
})();
