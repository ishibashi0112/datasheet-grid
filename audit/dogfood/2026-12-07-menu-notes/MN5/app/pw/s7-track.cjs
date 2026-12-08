// 変更の取り消しの項目・保存・読み込み中・自分の項目と混ぜる(?menu=custom)・名前だけ(?menu=names)
const L = require('./lib.cjs');
(async () => {
  const out = (k, v) => console.log(k, JSON.stringify(v));
  {
    const { browser, page, logs } = await L.setup('');
    await page.evaluate(() => { window.__mn5server.failRate = 0; });
    // セルを 2 つ直す
    await L.clickCell(page, 'H-000003', 'staff');
    await page.keyboard.type('abc');
    await page.keyboard.press('Enter');
    await L.clickCell(page, 'H-000003', 'checker');
    await page.keyboard.type('xyz');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    await L.rightClickCell(page, 'H-000003', 'staff');
    out('1 menu on changed cell', await L.menuItems(page));
    await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s7-revert-menu.png' });
    await L.chooseMenu(page, 'このセルの変更を取り消す');
    out('1 after revert cell', (await L.rowsInfo(page, ['H-000003'])).pick['H-000003'].row.staff, (await L.rowsInfo(page, ['H-000003'])).pick['H-000003'].row.checker);
    await L.rightClickCell(page, 'H-000003', 'checker');
    out('1 menu on other changed cell', await L.menuItems(page));
    await page.keyboard.press('Escape');
    await page.keyboard.press('Control+Z');
    await page.waitForTimeout(300);
    out('1 after undo revert', (await L.rowsInfo(page, ['H-000003'])).pick['H-000003'].row.staff);
    // 保存
    await page.getByRole('button', { name: '保存' }).click();
    await page.waitForTimeout(1200);
    out('2 toasts', await page.evaluate(() => window.__mn5.toasts().map((t) => t.text)));
    await L.rightClickCell(page, 'H-000003', 'staff');
    out('2 menu after save', await L.menuItems(page));
    await page.keyboard.press('Escape');
    // 読み込み中(取り直し)のメニュー
    await page.getByRole('button', { name: '取り直す' }).click();
    await page.waitForTimeout(100);
    await L.rightClickCell(page, 'H-000005', 'staff');
    out('3 menu while loading', await L.menuItems(page));
    await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s7-loading-menu.png' });
    await page.keyboard.press('Escape');
    await L.clickCell(page, 'H-000005', 'staff');
    await page.keyboard.press('Shift+F2');
    await page.waitForTimeout(200);
    out('3 note while loading', await L.noteDialog(page));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1200);
    await L.rightClickCell(page, 'H-000005', 'staff');
    out('3 menu after loading', await L.menuItems(page));
    await page.keyboard.press('Escape');
    console.log('LOGS', logs.filter((l) => !l.includes('EFFECT_WRITES') && !l.startsWith('[EFFECT')).join('\n'));
    await browser.close();
  }
  {
    const { browser, page, logs } = await L.setup('?menu=custom');
    await L.rightClickCell(page, 'H-000004', 'staff');
    out('4 custom menu', await L.menuItems(page));
    out('4 custom item a11y', await page.evaluate(() => [...document.querySelectorAll('.ssg-menu-panel [role="menuitem"]')].slice(-2).map((e) => ({ name: e.getAttribute('aria-label') ?? e.textContent, keys: e.getAttribute('aria-keyshortcuts') }))));
    await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s7-custom-menu.png' });
    await L.chooseMenu(page, 'この行を複製');
    await page.waitForTimeout(300);
    out('4 rows after duplicate', await L.idsAround(page, 2, 1, 4));
    await page.keyboard.press('Control+Z');
    await page.waitForTimeout(300);
    out('4 undo after app-side duplicate', await L.idsAround(page, 2, 1, 4));
    await L.rightClickRowHeader(page, 'H-000006');
    out('4 custom rowheader', await L.menuItems(page));
    await page.keyboard.press('Escape');
    await browser.close();
    console.log('LOGS', logs.filter((l) => !l.includes('EFFECT_WRITES') && !l.startsWith('[EFFECT')).join('\n'));
  }
  {
    const { browser, page, logs } = await L.setup('?menu=names');
    await L.rightClickCell(page, 'H-000004', 'staff');
    out('5 names menu', await L.menuItems(page));
    await page.keyboard.press('Escape');
    await L.rightClickRowHeader(page, 'H-000006');
    out('5 names rowheader', await L.menuItems(page));
    out('5 native? (no panel)', await page.evaluate(() => !document.querySelector('.ssg-menu-panel')));
    await page.keyboard.press('Escape');
    await L.rightClickCell(page, 'H-000002', 'staff');
    out('5 names note cell', await L.menuItems(page));
    await browser.close();
    console.log('LOGS', logs.filter((l) => !l.includes('EFFECT_WRITES') && !l.startsWith('[EFFECT')).join('\n'));
  }
})();
