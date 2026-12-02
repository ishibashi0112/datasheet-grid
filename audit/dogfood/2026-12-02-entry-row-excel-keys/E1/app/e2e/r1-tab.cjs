// R1: 下書きの最後の列で(編集せずに)Tab → グリッドの外へ出る
const { openMin, activeMin, focusMin, cnt } = require('./min-lib.cjs');
(async () => {
  for (const variant of ['editing', 'not-editing']) {
    const { browser, page, logs } = await openMin('n=5');
    const p = (...a) => console.log(variant, ...a);
    const c = await page.locator('.ssg-body-row--new [data-ssg-col-key="code"]').first().boundingBox();
    await page.mouse.click(c.x + 20, c.y + 10);
    await page.keyboard.type('X-1'); await page.keyboard.press('Tab');
    await page.keyboard.type('N1'); await page.keyboard.press('Tab');
    if (variant === 'editing') await page.keyboard.type('5');
    p('before last Tab', JSON.stringify(await activeMin(page)), await focusMin(page), 'rows', await cnt(page));
    await page.keyboard.press('Tab'); await page.waitForTimeout(300);
    p('after last Tab', JSON.stringify(await activeMin(page)), await focusMin(page), 'rows', await cnt(page));
    await page.keyboard.type('Y'); await page.waitForTimeout(200);
    p('typed Y → rows', JSON.stringify(await page.evaluate(() => window.__min.rows().slice(-2))), 'newRow', await page.evaluate(() => document.querySelector('.ssg-body-row--new')?.getAttribute('data-ssg-new-row')));
    await browser.close();
  }
})();
