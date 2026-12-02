// Main app: first edit of the empty new row (editor still open), then click outside the grid.
const { open, reset, state, SHOTS } = require('./lib');
(async () => {
  for (const target of ['h1', 'theme-toggle', 'reload']) {
    await reset('never');
    const { browser, page } = await open({});
    const k = page.keyboard;
    await page.evaluate(() => window.__grid.focusNewRow());
    await k.press('ArrowRight'); await k.press('ArrowRight'); // description
    await k.type('Only description typed');
    if (target === 'h1') await page.click('h1');
    else await page.click(`[data-testid=${target}]`);
    await page.waitForTimeout(1500);
    const s = await state(page);
    console.log(target.padEnd(13), 'newRow', s.newRow, 'rowsLen', s.rowsLen, 'added', s.changes.addedCount, 'save button:', await page.textContent('[data-testid=save]'), 'disabled', await page.$eval('[data-testid=save]', (b) => b.disabled), 'focus', s.focus);
    if (target === 'h1') await page.screenshot({ path: `${SHOTS}/f13-draft-left.png` });
    await browser.close();
  }
})();
