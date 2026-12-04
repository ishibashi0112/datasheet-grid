const { open, sleep } = require('./lib.cjs');
(async () => {
  for (const track of ['', '&track=true']) {
    const { browser, page } = await open({ query: '?initial=imported&deco=none&rows=20000&logInRowsChange' + track });
    await sleep(2500);
    await page.locator('.ssg-body-row[data-row-key="P000002"] [data-ssg-col-key="stock"]').click();
    await page.keyboard.type('4242'); await page.keyboard.press('Enter');
    await sleep(800);
    const r = await page.evaluate(() => ({ ev: window.__app.events.filter((e) => e.type !== 'parsed').map((e) => e.type + ' ' + JSON.stringify(e.detail)), now: (() => { const c = window.__app.grid().getChanges(); return { cells: c.cellCount, rows: c.rowCount }; })() }));
    console.log(track || 'baseline', JSON.stringify(r));
    await browser.close();
  }
})();
