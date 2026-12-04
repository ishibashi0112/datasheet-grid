// 保存(600ms)の間に直した値: ガイドの書き方 setBaseline(rows()) だと送っていない変更が「保存済み」になるか
const { open } = require('./lib.cjs');
(async () => {
  for (const save of ['guide', 'sent']) {
    const { browser, page } = await open(`http://localhost:5675/?presence=off&save=${save}`);
    await page.evaluate(() => { window.__forceFail = false; });
    await page.click('[data-test=publish]');
    // 保存の間にセルを直す
    await page.locator('.ssg-body-row[data-row-key="S-00003"] [data-ssg-col-key="memo"]').click();
    await page.keyboard.type('during save'); await page.keyboard.press('Enter');
    await page.waitForTimeout(1300);
    const r = await page.evaluate(() => { const a = window.__app; const log = a.serverLog.at(-1); return { serverGotIt: JSON.stringify(log.body).includes('during save'), rowValue: a.rawRows().find((x) => x.id === 'S-00003').memo, baselineValue: a.baseline().find((x) => x.id === 'S-00003').memo, changes: a.grid.getChanges().cellCount, bar: document.querySelector('.ssg-bar-chip--diff')?.textContent }; });
    console.log(save, r);
    // 次の公開で送られるか
    await page.click('[data-test=publish]'); await page.waitForTimeout(1300);
    console.log(save, 'next publish sends it?', await page.evaluate(() => JSON.stringify(window.__app.serverLog.at(-1).body).includes('during save')));
    await browser.close();
  }
})();
