// エディタを開いたまま「公開する」を押す
const { open } = require('./lib.cjs');
(async () => {
  for (const mode of ['signal', 'store']) {
    const { browser, page } = await open(`http://localhost:5675/?presence=off&rows=${mode}`);
    await page.evaluate(() => { window.__forceFail = false; });
    await page.locator('.ssg-body-row[data-row-key="S-00003"] [data-ssg-col-key="memo"]').dblclick();
    await page.keyboard.type('open editor');
    await page.click('[data-test=publish]');
    await page.waitForTimeout(1300);
    console.log(mode, await page.evaluate(() => { const a = window.__app; const log = a.serverLog.at(-1); return { serverGotIt: JSON.stringify(log.body).includes('open editor'), row: a.rawRows().find((x) => x.id === 'S-00003').memo, base: a.baseline().find((x) => x.id === 'S-00003').memo, changesNow: a.grid.getChanges().cellCount }; }));
    await browser.close();
  }
})();
