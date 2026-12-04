// 検索バーが開いたまま、グリッドで Ctrl+F / Ctrl+H を押したときのフォーカス
const { open, activeInfo } = require('./lib.cjs');
const fmt = (a) => a ? `${a.tag} label=${a.label ?? ''} findbar=${a.inFindBar}` : 'null';
async function toGrid(page) {
  for (let i = 0; i < 4; i++) { const a = await activeInfo(page); if (!a.inFindBar) return; await page.keyboard.press('Shift+Tab'); }
}
(async () => {
  const { browser, page } = await open({ query: '/?fail=0' });
  await page.locator('.ssg-body-cell').nth(1).click();
  for (const key of ['Control+f', 'Control+h']) {
    await page.keyboard.press(key);
    await page.keyboard.type('申請');
    await page.waitForTimeout(300);
    await toGrid(page);
    console.log(`${key} で開いて グリッドへ戻った:`, fmt(await activeInfo(page)));
    for (const k2 of ['Control+f', 'Control+h']) {
      await page.keyboard.press(k2);
      await page.waitForTimeout(200);
      console.log(`  開いたままグリッドで ${k2}:`, fmt(await activeInfo(page)));
      await toGrid(page);
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    console.log('  Esc(グリッドで):', await page.evaluate(() => !!document.querySelector('main .ssg-find-bar')), fmt(await activeInfo(page)));
    if (await page.evaluate(() => !!document.querySelector('main .ssg-find-bar'))) { await page.keyboard.press('Control+f'); await page.keyboard.press('Escape'); }
  }
  await browser.close();
})();
