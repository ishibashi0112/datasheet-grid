const { open, changes, active, rowsLen, focusInfo, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  const nr = () => page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'));
  const st = async (l) => console.log(l.padEnd(30), 'rows', await rowsLen(page), 'nr', await nr(), 'act', JSON.stringify(await active(page)), 'focus', (await focusInfo(page)).slice(0, 50), 'sort', JSON.stringify(await page.evaluate(() => window.__e4.grid().getState().sort)));
  await page.locator('.ssg-shell').focus();
  await k.press('ArrowDown'); await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home');
  await k.type('2026-12-25'); await k.press('Tab');
  await k.press('ArrowRight'); await k.type('07:00'); await k.press('Tab');
  await st('draft');
  // 出勤の列(アクティブ: 退勤)で Alt+↓ → 列メニュー
  await k.press('Alt+ArrowDown');
  await page.waitForTimeout(200);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((e) => e.textContent.trim()));
  console.log('menu items', JSON.stringify(items));
  await st('menu open');
  // 「昇順」へ
  for (let i = 0; i < 6; i++) {
    const f = await page.evaluate(() => document.activeElement.textContent.trim());
    if (/昇順/.test(f)) break;
    await k.press('ArrowDown');
  }
  await k.press('Enter');
  await page.waitForTimeout(200);
  await st('sorted asc');
  await page.screenshot({ path: SHOTS + '24-sorted-with-draft.png' });
  // 下書きを続ける
  await k.press('End'); await k.type('sort-test'); await k.press('Enter');
  await page.waitForTimeout(200);
  await st('Enter in note');
  const c = await changes(page);
  console.log('added', JSON.stringify(c.added.map((a) => a.row)));
  const idx = await page.evaluate(() => { const g = window.__e4.grid(); const c = g.getChanges(); return c.added.map((a) => g.getViewRowIndex(a.rowKey)); });
  console.log('view index of added', idx);
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
