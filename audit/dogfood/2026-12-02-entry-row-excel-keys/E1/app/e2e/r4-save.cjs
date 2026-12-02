// R4: 保存を待つ間の変更が、応答の行を今の行へ重ねて applyRows(..., { asSaved: true }) で渡すと保存済み扱いになって消える
const { openMin } = require('./min-lib.cjs');
(async () => {
  for (const apply of ['merge', 'none', 'refetch']) {
    const { browser, page } = await openMin('n=10&delay=2500&apply=' + apply);
    const p = (...a) => console.log('[' + apply + ']', ...a);
    const click = async (sel) => { const b = await page.locator(sel).first().boundingBox(); await page.mouse.click(b.x + 20, b.y + 10); };
    const ch = () => page.evaluate(() => { const c = window.__min.grid().getChanges(); return { rows: c.rows.map((r) => r.rowKey + ':' + r.columnKeys.join(',')), added: (c.added || []).map((a) => a.rowKey + ':' + a.row.code), removed: (c.removed || []).map((r) => r.rowKey) }; });
    // 送る前の変更: r1 の数量 / 入力行で 1 行 / r5 を消す
    await click('.ssg-body-row[data-row-key="r1"] [data-ssg-col-key="qty"]');
    await page.keyboard.type('100'); await page.keyboard.press('Enter');
    await page.evaluate(() => window.__min.grid().focusNewRow()); await page.waitForTimeout(200);
    await page.keyboard.type('NEW-A'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
    await page.evaluate(() => window.__min.grid().applyRows((prev) => prev.filter((r) => r.id !== 'r5')));
    await page.waitForTimeout(100);
    p('sent', JSON.stringify(await ch()));
    // 保存(待つ)
    await page.evaluate(() => { window.__saving = window.__min.save(); });
    // 待つ間: r2 の数量 / 入力行で 1 行 / r6 を消す / r1 の品名
    await click('.ssg-body-row[data-row-key="r2"] [data-ssg-col-key="qty"]');
    await page.keyboard.type('200'); await page.keyboard.press('Enter');
    await page.evaluate(() => window.__min.grid().focusNewRow()); await page.waitForTimeout(200);
    await page.keyboard.type('NEW-B'); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
    await page.evaluate(() => window.__min.grid().applyRows((prev) => prev.filter((r) => r.id !== 'r6')));
    await click('.ssg-body-row[data-row-key="r1"] [data-ssg-col-key="name"]');
    await page.keyboard.type('changed'); await page.keyboard.press('Enter');
    p('before response', JSON.stringify(await ch()));
    await page.evaluate(() => window.__saving);
    await page.waitForTimeout(200);
    p('after response', JSON.stringify(await ch()));
    p('server has NEW-B?', await page.evaluate(() => window.__min.serverRows().some((r) => r.code === 'NEW-B')), 'server has r6?', await page.evaluate(() => window.__min.serverRows().some((r) => r.id === 'r6')), 'server r2.qty', await page.evaluate(() => window.__min.serverRows().find((r) => r.id === 'r2').qty));
    await browser.close();
  }
})();
