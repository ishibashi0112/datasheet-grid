const { open, rowsLen } = require('./lib.cjs');
(async () => {
  for (const [label, code] of [['setActiveCell(0,0)', 'g.setActiveCell(0, 0)'], ['selectCell(0,0)', 'g.selectCell(0, 0)'], ['scrollToTop()', 'g.scrollToTop()']]) {
    const { browser, page } = await open('?rows=30');
    await page.click('#btn-add'); await page.keyboard.type('h-1'); await page.keyboard.press('Tab'); await page.waitForTimeout(100);
    await page.evaluate((code) => { const g = window.__e5.grid(); eval(code); }, code); await page.waitForTimeout(300);
    console.log(label.padEnd(22), 'rows', await rowsLen(page), 'active', JSON.stringify(await page.evaluate(() => window.__e5.grid().getActiveCell())), 'focus', await page.evaluate(() => document.activeElement?.className), 'newRow', await page.evaluate(() => document.querySelector('.ssg-body-row--new[data-pane=left]')?.getAttribute('data-ssg-new-row') ?? 'not rendered'));
    await browser.close();
  }
})();
