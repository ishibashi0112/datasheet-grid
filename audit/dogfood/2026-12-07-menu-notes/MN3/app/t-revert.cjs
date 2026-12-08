process.env.BASE = 'http://localhost:5783/app/dist/index.html';
const { open, rclick, click, menuItems, closeMenu } = require('./lib.cjs');
(async () => {
  {
    const { browser, page } = await open('rows=2000&failRate=0&track=1');
    const r = (k) => page.evaluate((k) => window.__mn3.rows().find((x) => x.id === k), k);
    const orig5 = await r('T000005'); const orig6 = await r('T000006');
    await page.evaluate(() => window.__mn3.grid().setCellValues([{ rowKey: 'T000005', columnKey: 'memo', value: 'A' }, { rowKey: 'T000005', columnKey: 'amount', value: 1 }, { rowKey: 'T000006', columnKey: 'memo', value: 'B' }]));
    await page.waitForTimeout(300);
    await page.evaluate(() => window.__mn3.grid().selectRange({ start: { row: 4, col: 3 }, end: { row: 5, col: 4 } }));
    await rclick(page, 'T000005', 'memo');
    const m = await menuItems(page);
    console.log('revert items (range, on unsaved cell):', JSON.stringify(m.items.slice(-4)));
    await page.getByRole('menuitem', { name: 'このセルの変更を取り消す' }).click();
    await page.waitForTimeout(300);
    console.log('after cell revert', JSON.stringify([(await r('T000005')).memo === orig5.memo, (await r('T000005')).amount, (await r('T000006')).memo]));
    await rclick(page, 'T000005', 'amount');
    console.log('menu now:', JSON.stringify((await menuItems(page)).items.slice(-3)));
    await page.getByRole('menuitem', { name: '選択範囲の変更を取り消す' }).click();
    await page.waitForTimeout(300);
    console.log('after range revert', JSON.stringify([(await r('T000005')).amount === orig5.amount, (await r('T000006')).memo === orig6.memo]), 'changes', JSON.stringify(await page.evaluate(() => window.__mn3.grid().getChanges().summary ?? window.__mn3.grid().getChanges().rows.length)));
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(300);
    console.log('undo range revert →', JSON.stringify([(await r('T000005')).amount, (await r('T000006')).memo]));
    await browser.close();
  }
  {
    const { browser, page } = await open('rows=2000&failRate=0&pagination=1');
    await page.evaluate(() => window.__mn3.grid().setPage(1));
    await page.waitForTimeout(300);
    const v = await page.evaluate(() => window.__mn3.grid().getExportData({ includeNotes: true, scope: 'view' }).notes.filter((n) => n.text.indexOf('高額') < 0));
    const p = await page.evaluate(() => { const d = window.__mn3.grid().getExportData({ includeNotes: true, scope: 'page' }); return { rows: d.rows.length, notes: d.notes.slice(0, 5) }; });
    console.log('export view notes (written only)', JSON.stringify(v), '\nexport page', JSON.stringify(p));
    await browser.close();
  }
})();
