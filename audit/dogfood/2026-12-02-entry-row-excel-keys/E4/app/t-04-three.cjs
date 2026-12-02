const { open, changes, active, rowsLen, lastRows, focusInfo, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  const show = async (label) => {
    const c = await changes(page);
    const nr = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-ssg-new-row]')].map((r) => r.getAttribute('data-ssg-new-row')))].join(','));
    const bar = await page.evaluate(() => document.querySelector('.ssg-bar-chip--unsaved')?.textContent ?? '');
    console.log(`${label.padEnd(30)} act=${JSON.stringify(await active(page))} rows=${await rowsLen(page)} new=${nr} added=${c.addedCount} upd=${c.rowCount}/${c.cellCount} removed=${c.removedCount} bar="${bar}" focus=${await focusInfo(page)}`);
    return c;
  };
  for (let n = 0; n < 7; n++) await k.press('Tab');
  await k.press('ArrowDown');
  await k.press('Control+End');
  await k.press('ArrowDown');
  await k.press('Home');
  // 行 1: Enter で確定(日付だけ → 社員は ↓ で → Enter)
  await k.type('2026-12-18'); await k.press('Tab');
  await k.press('Enter'); await k.press('ArrowDown'); await k.press('Enter'); // 社員: 開いて 1 つ下 → 確定(行になる)
  await show('row1 Enter on employee');
  // 行 2: 最後の列の Tab で確定
  await k.press('Home');
  await k.type('2026-12-18'); await k.press('Tab');
  await k.press('F2'); await k.press('ArrowDown'); await k.press('ArrowDown'); await k.press('Tab');
  await show('row2 employee Tab');
  await k.type('09:00'); await k.press('Tab');
  await k.type('18:00'); await k.press('Tab');
  await show('row2 times');
  await k.press('Tab'); await k.press('Tab'); // 休憩・区分はそのまま
  await show('row2 at note');
  await k.type('客先'); await k.press('Tab');
  await show('row2 Tab on last col');
  // 行 3: 打ってから矢印で上の行へ移る
  await k.type('2026-12-19');
  await k.press('Enter');
  await show('row3 Enter on date');
  await k.press('ArrowUp');
  await show('row3 ArrowUp');
  const last = await lastRows(page, 3);
  console.log(JSON.stringify(last));
  await page.screenshot({ path: SHOTS + '04a-three-added.png' });
  // 元に戻す
  for (let i = 0; i < 4; i++) {
    await k.press('Control+z');
    await page.waitForTimeout(50);
    await show('Ctrl+Z #' + (i + 1));
  }
  for (let i = 0; i < 4; i++) {
    await k.press('Control+y');
    await page.waitForTimeout(50);
    await show('Ctrl+Y #' + (i + 1));
  }
  const c = await changes(page);
  console.log(JSON.stringify(c.added.map((a) => a.row)));
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
