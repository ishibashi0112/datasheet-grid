const P = require('./pglib.cjs');
(async () => {
  for (const port of [5696, 5686]) {
    const { browser, page } = await P.open(port, 'orders', { query: 'delay=200&bar=default' });
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
    await page.waitForTimeout(400);
    const H = (fn, a) => page.evaluate(fn, a);
    await P.clickCell(page, 2, 'qty');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Control+a');
    await page.keyboard.type('-9');
    // 別のセルを押す
    await P.clickCell(page, 5, 'customer');
    await page.waitForTimeout(300);
    const a = { focus: await H(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.className), err: await H(() => document.querySelector('.ssg-cell-editor-error')?.textContent || null), active: await H(() => window.__h.orders.getActiveCell()), q: await P.cellText(page, 2, 'qty') };
    // 表の外(ツールバーのボタン以外の所)を押す
    await P.clickCell(page, 2, 'qty');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Control+a');
    await page.keyboard.type('-9');
    await page.mouse.click(1300, 800);
    await page.waitForTimeout(300);
    const b = { focus: await H(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName), err: await H(() => document.querySelector('.ssg-cell-editor-error')?.textContent || null), q: await P.cellText(page, 2, 'qty') };
    console.log(port, JSON.stringify({ clickOtherCell: a, clickOutside: b }));
    await browser.close();
  }
})();
