const { open } = require('./lib.cjs');
(async () => {
  for (const path of ['/', '/nospan']) {
    console.log('=====', path);
    const { browser, page } = await open(path, { clipboard: true });
    const rowsOf = (ids) => page.evaluate((ids) => { const d = window.__grid.getExportData({ includeRowKeys: true }); return ids.map((id) => { const i = d.rowKeys.indexOf(id); return id + ':' + d.rows[i].map((c) => c.text).join('|'); }); }, ids);
    const changes = async () => page.evaluate(() => { const c = window.__rowsChanges; const out = c.map((x) => x.changed.map((r) => r.id)); window.__rowsChanges = []; return out; });
    const skipped = async () => page.evaluate(() => { const c = window.__pasteSkipped; const out = c.map((p) => p.cells.map((x) => `${x.rowKey}.${x.columnKey}="${x.text}" ${x.reason}`)); window.__pasteSkipped = []; return out; });
    const paste = async (text) => { await page.evaluate((t) => navigator.clipboard.writeText(t), text); await page.keyboard.press('Control+v'); await page.waitForTimeout(300); };
    console.log('Q1: 同じ値 "Sales East" x3 を r1 team に');
    await page.mouse.click(100, 180);
    await paste('Sales East\nSales East\nSales East');
    console.log('  changes', JSON.stringify(await changes()), 'skipped', JSON.stringify(await skipped()));
    console.log('Q2: 同じ値 "Sales East" x1 を r1 team に');
    await page.mouse.click(100, 180);
    await paste('Sales East');
    console.log('  changes', JSON.stringify(await changes()), 'skipped', JSON.stringify(await skipped()));
    console.log('Q3: r7 Thu..Sun を Ctrl+X → r2 Thu へ');
    await page.mouse.click(630, 396);
    if (path === '/nospan') { await page.keyboard.down('Shift'); await page.mouse.click(950, 396); await page.keyboard.up('Shift'); }
    await page.keyboard.press('Control+x'); await page.waitForTimeout(200);
    console.log('  clip', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
    console.log('  before', await rowsOf(['p002', 'p007']));
    await page.mouse.click(630, 216);
    await page.keyboard.press('Control+v'); await page.waitForTimeout(300);
    console.log('  changes', JSON.stringify(await changes()), 'skipped', JSON.stringify(await skipped()));
    console.log('  after', await rowsOf(['p002', 'p007']));
    await browser.close();
  }
})();
