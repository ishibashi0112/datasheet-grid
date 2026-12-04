// 検索バーと置換の段の見た目(ライト / ダーク、倍率 2)
const L = require('./lib.cjs');
const base = process.argv[2] ?? 'http://localhost:5663/';
const tag = process.argv[3] ?? 'dev';
(async () => {
  const { browser, page, logs } = await L.open(base + '?rows=2000', { dsf: 2 });
  for (const dark of [false, true]) {
    if (dark) { await page.locator('label', { hasText: 'ダーク' }).click(); await page.waitForTimeout(300); }
    await page.locator('[data-row-key="1"] [data-ssg-col-key="name"]').first().click();
    await page.keyboard.press('Control+h');
    await page.keyboard.type('セット'); await page.waitForTimeout(400);
    await page.locator('.ssg-find-bar input[aria-label="置換後の文字"]').click();
    await page.keyboard.type('組');
    await page.locator('.ssg-find-bar button', { hasText: 'すべて置換' }).click();
    await page.waitForTimeout(500);
    const box = await page.locator('.ssg-find-bar').boundingBox();
    await page.screenshot({ path: `${L.SHOTS}/16-${tag}-bar-${dark ? 'dark' : 'light'}.png`, clip: { x: box.x - 260, y: box.y - 60, width: box.width + 280, height: box.height + 140 } });
    // 閉じた形(▸)
    await page.locator('.ssg-find-bar-toggle').click(); await page.waitForTimeout(300);
    const box2 = await page.locator('.ssg-find-bar').boundingBox();
    await page.screenshot({ path: `${L.SHOTS}/16-${tag}-bar-collapsed-${dark ? 'dark' : 'light'}.png`, clip: { x: box2.x - 20, y: box2.y - 10, width: box2.width + 40, height: box2.height + 20 } });
    const styles = await page.evaluate(() => { const i = document.querySelector('.ssg-find-bar input'); const b = document.querySelector('.ssg-find-bar-btn'); const cs = getComputedStyle(i); const bs = getComputedStyle(b); return { input: [cs.borderTopWidth, cs.borderTopStyle, cs.backgroundColor, cs.color, cs.fontSize, cs.padding], btn: [bs.backgroundColor, bs.borderTopWidth, bs.cursor, bs.color], focusAfterToggle: document.activeElement?.className }; });
    console.log(dark ? 'dark' : 'light', JSON.stringify(styles));
    await page.keyboard.press('Escape');
  }
  // 「選んだ範囲だけ」(ダーク)
  await page.evaluate(() => window.__rc3.handle().selectRange({ start: { row: 1, col: 3 }, end: { row: 9, col: 5 } }));
  await page.keyboard.press('Control+h');
  await page.locator('.ssg-find-bar label', { hasText: '選んだ範囲だけ' }).click();
  await page.locator('.ssg-find-bar input[aria-label="検索文字列"]').click();
  await page.keyboard.type('(株)'); await page.waitForTimeout(500);
  await page.screenshot({ path: `${L.SHOTS}/16-${tag}-scope-dark.png`, clip: { x: 0, y: 90, width: 1400, height: 450 } });
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
