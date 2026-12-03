// 検索バーと置換の段・知らせ・固定列・ダーク・forced-colors の見た目
const { open, shot } = require('./lib.cjs');
(async () => {
  for (const mode of ['light', 'dark', 'forced']) {
    const { browser, page } = await open({ query: '/?fail=0' + (mode === 'dark' ? '&theme=dark' : ''), forcedColors: mode === 'forced' ? 'active' : 'none', colorScheme: mode === 'dark' ? 'dark' : 'light', dsf: 2 });
    await page.locator('.ssg-body-cell').nth(1).click();
    // 選択の範囲(用語〜読みの 1〜8 行)
    await page.keyboard.press('Control+Home');
    await page.keyboard.press('ArrowRight');
    for (let i = 0; i < 7; i++) await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Control+h');
    await page.locator('main .ssg-find-bar input[type=checkbox]').check();
    await page.locator('main .ssg-find-bar-input').first().fill('申請');
    await page.waitForTimeout(400);
    await page.locator('main .ssg-find-bar-input').nth(1).fill('届');
    await page.locator('main .ssg-find-bar-input').nth(1).press('Enter');
    await page.waitForTimeout(300);
    await shot(page, `10-findbar-${mode}`, { clip: { x: 0, y: 100, width: 1300, height: 460 } });
    // 飛ばす知らせ(読みの列で「しんせい」→「シンセイ」は断られる)
    await page.locator('main .ssg-find-bar-input').first().fill('しんせい');
    await page.waitForTimeout(400);
    await page.locator('main .ssg-find-bar-input').nth(1).fill('シンセイ');
    await page.locator('main .ssg-find-bar-text-btn', { hasText: 'すべて置換' }).click();
    await page.waitForTimeout(500);
    const msg = await page.evaluate(() => document.querySelector('main .ssg-find-bar-message')?.textContent);
    console.log(mode, '知らせ:', msg);
    await shot(page, `10b-findbar-skip-${mode}`, { clip: { x: 800, y: 100, width: 500, height: 200 } });
    await browser.close();
  }
})();
