const { open, menuItems, cellBox, click, closeMenu } = require('./lib.cjs');
(async () => {
  {
    const { browser, page } = await open('rows=2000&span=1');
    const b = await cellBox(page, 'T000001', 'date');
    console.log('date box', JSON.stringify(b));
    await page.mouse.click(b.x + b.width / 2, b.y + 20, { button: 'right' });
    await page.waitForTimeout(250);
    console.log('spanned date (top)', JSON.stringify(await menuItems(page)));
    await page.screenshot({ path: 'shots/span-date-menu.png' });
    await closeMenu(page);
    // 結合したセルの範囲の外で「内容を消す」→ どの行が消えるか
    await page.mouse.click(b.x + b.width / 2, b.y + 20, { button: 'right' });
    await page.waitForTimeout(250);
    const before = await page.evaluate(() => window.__mn3.rows().slice(0, 45).map((r) => r.date));
    await page.getByRole('menuitem', { name: '内容を消す' }).click();
    await page.waitForTimeout(400);
    const after = await page.evaluate(() => window.__mn3.rows().slice(0, 45).map((r) => r.date));
    const changed = after.map((d, i) => (d !== before[i] ? i : -1)).filter((i) => i >= 0);
    console.log('clear on spanned date: changed rows idx', changed.length, changed[0], changed[changed.length - 1], 'sample', JSON.stringify(after.slice(38, 42)));
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(300);
    const undone = await page.evaluate(() => window.__mn3.rows().slice(0, 45).map((r) => r.date));
    console.log('after undo equal before?', JSON.stringify(undone) === JSON.stringify(before));
    await browser.close();
  }
  {
    const { browser, page } = await open('rows=2000&tree=1');
    const disp = await page.evaluate(() => {
      const c = document.querySelector('[role=row][data-row-key="T000001"] [data-ssg-col-key="amount"]');
      return { text: c.textContent, cls: c.className, ro: c.getAttribute('aria-readonly') };
    });
    console.log('tree parent amount cell', JSON.stringify(disp), 'raw', await page.evaluate(() => window.__mn3.rows()[0].amount));
    // Delete キー
    await click(page, 'T000001', 'amount');
    await page.keyboard.press('Delete');
    await page.waitForTimeout(300);
    console.log('after Delete key raw', await page.evaluate(() => window.__mn3.rows()[0].amount), 'rowsChanges', await page.evaluate(() => window.__mn3.rowsChanges.length));
    // メニューの「内容を消す」
    const b = await cellBox(page, 'T000001', 'amount');
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' });
    await page.waitForTimeout(250);
    console.log(JSON.stringify(await menuItems(page)));
    await page.getByRole('menuitem', { name: '内容を消す' }).click();
    await page.waitForTimeout(300);
    console.log('after menu clear raw', await page.evaluate(() => window.__mn3.rows()[0].amount), 'rowsChanges', await page.evaluate(() => window.__mn3.rowsChanges.length));
    // 切り取り
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' });
    await page.waitForTimeout(250);
    await page.getByRole('menuitem', { name: '切り取り' }).click();
    await page.waitForTimeout(300);
    const clip = await page.evaluate(() => navigator.clipboard.readText());
    console.log('clipboard after cut of aggregate', JSON.stringify(clip));
    await closeMenu(page);
    // 「17,725 で絞り込む」の結果
    await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { button: 'right' });
    await page.waitForTimeout(250);
    const items = await menuItems(page);
    const f = items.items.find((t) => t.includes('絞り込む'));
    console.log('filter item', f);
    await page.getByRole('menuitem', { name: /絞り込む/ }).click();
    await page.waitForTimeout(500);
    console.log('state filters', JSON.stringify(await page.evaluate(() => window.__mn3.grid().getState().filters)));
    console.log('rows shown', JSON.stringify(await page.evaluate(() => window.__mn3.grid().getRowCounts())));
    await page.screenshot({ path: 'shots/tree-filter-agg.png' });
    await browser.close();
  }
})();
