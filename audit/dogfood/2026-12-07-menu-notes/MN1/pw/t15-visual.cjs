const { chromium } = require('playwright');
const { open, menuItems, rightClick, click, clickMenu, cellBox, visibleRowKeys } = require('./common.cjs');
const dlgRect = (page) => page.evaluate(() => document.querySelector('.ssg-note-editor')?.getBoundingClientRect().toJSON());
(async () => {
  // ダーク
  {
    const { browser, page, consoleMsgs } = await open({ dsf: 2 });
    await page.getByRole('button', { name: 'ダーク' }).click();
    await page.waitForTimeout(500);
    // 読めない環境の貼り付けも見る
    await page.evaluate(() => { Object.defineProperty(navigator.clipboard, 'readText', { value: undefined, configurable: true }); });
    await click(page, 'part-2', 'memo');
    await page.keyboard.type('直した');
    await page.keyboard.press('Enter');
    await rightClick(page, 'part-2', 'memo');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.screenshot({ path: '../shots/25-dark-menu.png' });
    await page.keyboard.press('Escape');
    await rightClick(page, 'part-1', 'name');
    await clickMenu(page, 'メモを編集');
    await page.waitForTimeout(300);
    await page.screenshot({ path: '../shots/26-dark-note.png' });
    const colors = await page.evaluate(() => { const d = document.querySelector('.ssg-note-editor'); const t = d.querySelector('textarea'); const cs = getComputedStyle(d); const ts = getComputedStyle(t); return { bg: cs.backgroundColor, color: cs.color, taBg: ts.backgroundColor, taColor: ts.color, theme: d.closest('.ssg-theme-dark') ? 'dark-class' : (d.className) }; });
    console.log('dark note colors', JSON.stringify(colors));
    await page.keyboard.press('Escape');
    // 右に固定した列(状態)のメモ
    await rightClick(page, 'part-10', 'status');
    await clickMenu(page, 'メモを編集');
    await page.waitForTimeout(300);
    console.log('状態の列のメモ', JSON.stringify(await dlgRect(page)), 'cell', JSON.stringify(await cellBox(page, 'part-10', 'status')));
    await page.screenshot({ path: '../shots/27-dark-note-pinned.png' });
    await page.keyboard.press('Escape');
    console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
    await browser.close();
  }
  // 狭い画面(760x520)・ページが縦に流れる
  {
    const { browser, page, consoleMsgs } = await open({ viewport: { width: 760, height: 520 } });
    await page.evaluate(() => localStorage.setItem('mn1-color-scheme', 'light'));
    await page.screenshot({ path: '../shots/28-narrow.png' });
    // 状態の列(右に固定・右端)
    const sb = await cellBox(page, 'part-3', 'status');
    await page.mouse.click(sb.x + 10, sb.y + 10);
    await page.keyboard.press('Shift+F2');
    await page.waitForTimeout(300);
    console.log('狭い: 状態のセル', JSON.stringify(sb), 'メモ', JSON.stringify(await dlgRect(page)));
    await page.screenshot({ path: '../shots/29-narrow-note-right.png' });
    await page.keyboard.type('狭い画面のメモ');
    // ページを縦に流す(表の外)
    const before = await dlgRect(page);
    await page.mouse.wheel(0, 0);
    await page.evaluate(() => window.scrollBy(0, 120));
    await page.waitForTimeout(300);
    const after = await dlgRect(page);
    console.log('ページを流す前', before?.top, '後', after?.top, 'セル', (await cellBox(page, 'part-3', 'status'))?.y, '開いたまま?', !!after);
    await page.screenshot({ path: '../shots/30-narrow-page-scrolled.png' });
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(300);
    await page.evaluate(() => window.scrollTo(0, 0));
    // 下の方の行でメニュー
    const v = await visibleRowKeys(page);
    const last = v[v.length - 1];
    await rightClick(page, last, 'name');
    const mr = await page.evaluate(() => document.querySelector('[role="menu"]')?.getBoundingClientRect().toJSON());
    console.log('下の行のメニュー', JSON.stringify(mr), 'viewport h 520');
    await page.screenshot({ path: '../shots/31-narrow-menu-bottom.png' });
    await page.keyboard.press('Escape');
    // 下の行でメモ
    await click(page, last, 'name');
    await page.keyboard.press('Shift+F2');
    await page.waitForTimeout(300);
    console.log('下の行のメモ', JSON.stringify(await dlgRect(page)));
    await page.screenshot({ path: '../shots/32-narrow-note-bottom.png' });
    console.log(consoleMsgs.filter(m => !m.includes('[vite]') && !m.includes('DevTools')).join('\n'));
    await browser.close();
  }
})();
