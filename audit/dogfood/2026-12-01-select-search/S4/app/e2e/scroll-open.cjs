const { open, shot, clickCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const geo = () => page.evaluate(() => { const p = document.querySelector('.ssg-select-editor-popover')?.getBoundingClientRect(); const i = document.querySelector('.ssg-cell-editor-input, .ssg-cell-editor')?.getBoundingClientRect(); return { pop: p && [Math.round(p.left), Math.round(p.top), Math.round(p.bottom)], input: i && [Math.round(i.left), Math.round(i.top), Math.round(i.bottom)], open: !!document.querySelector('.ssg-select-editor-popover') }; });
  for (const col of ['equipmentId', 'result']) {
    await clickCell(page, 'IN-00006', col, { dbl: true });
    await page.waitForTimeout(300);
    console.log(col, 'open', await geo());
    const g = await page.locator('main [role=grid]').boundingBox();
    await page.mouse.move(g.x + 1100, g.y + 450);
    for (const dy of [100, 100, 200]) {
      await page.mouse.wheel(0, dy);
      await page.waitForTimeout(300);
      console.log(`  wheel +${dy}`, await geo());
    }
    await shot(page, `19-scroll-open-${col}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    await page.mouse.wheel(0, -1000);
    await page.waitForTimeout(300);
  }
  await browser.close();
})();
