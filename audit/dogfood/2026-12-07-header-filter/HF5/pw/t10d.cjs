// 欄からキーで表へ戻った後の日本語の入力(IME)がどこへ入るか
const { open, counts, filters, filterInput, activeCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  const cdp = await page.context().newCDPSession(page);
  const f = async (l) => out.push(`${l}: focus=${await page.evaluate(() => `${document.activeElement?.tagName}.${document.activeElement?.className.split(' ')[0]} ${document.activeElement?.getAttribute('aria-label') ?? ''}`)} f=${JSON.stringify((await filters(page)).columnFilters)} shown=${(await counts(page)).shown}`);
  const reset = async () => { await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { staff: { kind: 'text', value: '佐藤' } } } })); await page.waitForTimeout(300); };
  const ime = async () => {
    for (const t of ['す', 'すず', 'すずき']) { await cdp.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length }); await page.waitForTimeout(80); }
    await cdp.send('Input.insertText', { text: '鈴木' });
    await page.waitForTimeout(500);
  };
  const exits = [
    ['↓', async () => { await page.keyboard.press('ArrowDown'); }],
    ['Esc', async () => { await page.keyboard.press('Escape'); }],
    ['Shift+Tab(最初の欄)', null],
    ['Tab(最後の欄)', null],
  ];
  for (const [name, fn] of exits) {
    await reset();
    if (name.startsWith('Shift+Tab')) { await (await filterInput(page, 'date')).click(); await page.keyboard.press('Shift+Tab'); }
    else if (name.startsWith('Tab')) { await (await filterInput(page, 'updatedAt')).click(); await page.keyboard.press('Tab'); }
    else { await (await filterInput(page, 'staff')).click(); await page.keyboard.press('End'); await fn(); }
    await page.waitForTimeout(300);
    await f(`${name} で表へ`);
    await ime();
    await f(`${name} の後に IME で すずき → 鈴木`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);
  }
  // 比べる: 表を押してから IME
  await reset();
  const hb = await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="staff"]').boundingBox();
  await page.mouse.click(hb.x + 30, hb.y + hb.height + 15);
  await page.waitForTimeout(300);
  await ime();
  await f('表を押した後に IME');
  console.log(out.join('\n'));
  await browser.close();
})();
