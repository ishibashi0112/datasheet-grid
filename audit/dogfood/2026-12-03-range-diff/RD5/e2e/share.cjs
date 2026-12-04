const { open } = require('./lib.cjs');
(async () => {
  for (const mode of ['signal', 'store']) {
    const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&share=1&rows=${mode}`);
    await page.locator('.ssg-body-row[data-row-key="S-00003"] [data-ssg-col-key="memo"]').click();
    await page.keyboard.type('edited'); await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    console.log(mode, await page.evaluate(() => { const a = window.__app; return { cur: a.rawRows().find((x) => x.id === 'S-00003').memo, base: a.baseline().find((x) => x.id === 'S-00003').memo, publishedObj: a.published.find((x) => x.id === 'S-00003').memo, changes: a.grid.getChanges().cellCount, marked: !!document.querySelector('.ssg-body-row[data-row-key="S-00003"] .ssg-body-cell--unsaved') }; }));
    await browser.close();
  }
})();
