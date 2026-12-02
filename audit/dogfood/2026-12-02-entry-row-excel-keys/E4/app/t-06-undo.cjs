const { open, changes, active, rowsLen, lastRows, focusInfo, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  const show = async (label) => {
    const c = await changes(page);
    const nr = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-ssg-new-row]')].map((r) => r.getAttribute('data-ssg-new-row')))].join(','));
    const bar = await page.evaluate(() => document.querySelector('.ssg-bar-chip--unsaved')?.textContent ?? '');
    const sum = await page.evaluate(() => document.querySelector('[data-testid=summary]').textContent);
    console.log(`${label.padEnd(26)} act=${JSON.stringify(await active(page))} rows=${await rowsLen(page)} new=${nr} added=${c.addedCount} keys=${c.added.map((a) => a.key.slice(0, 8)).join('/')} upd=${c.rowCount}/${c.cellCount} bar="${bar}" app="${sum}" focus=${(await focusInfo(page)).slice(0, 20)}`);
    return c;
  };
  for (let n = 0; n < 7; n++) await k.press('Tab');
  await k.press('ArrowDown'); await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home');
  const ledger = [];
  // 3 行: (1) Enter (2) 最後の列で編集して Tab (3) 打ってから ↑ で別の行へ
  await k.type('2026-12-18'); await k.press('Tab'); await k.press('Enter'); await k.press('ArrowDown'); await k.press('Enter');
  ledger.push({ date: '2026-12-18', employee: 'E002' });
  await show('row1 (Enter)');
  await k.press('Home');
  await k.type('2026-12-18'); await k.press('Tab'); await k.press('F2'); await k.press('ArrowDown'); await k.press('ArrowDown'); await k.press('Tab');
  await k.type('09:00'); await k.press('Tab'); await k.type('18:00'); await k.press('Tab'); await k.press('Tab'); await k.press('Tab');
  await k.type('chokko'); await k.press('Tab');
  ledger.push({ date: '2026-12-18', employee: 'E003', clockIn: '09:00', clockOut: '18:00', note: 'chokko' });
  await show('row2 (last col Tab)');
  await k.type('2026-12-19'); await k.press('Tab'); await k.type('08:30'); await k.press('Tab'); // 社員の列で打ち始め? → 実は 08:30 は社員 select で頭出し
  await show('row3 typed');
  await k.press('ArrowUp');
  await show('row3 ArrowUp');
  console.log(JSON.stringify((await lastRows(page, 3)).map(({ id, ...r }) => r)));
  await page.screenshot({ path: SHOTS + '06a-three.png' });
  for (let i = 0; i < 4; i++) { await k.press('Control+z'); await page.waitForTimeout(80); await show('Ctrl+Z #' + (i + 1)); }
  await page.screenshot({ path: SHOTS + '06b-undone.png' });
  for (let i = 0; i < 4; i++) { await k.press('Control+Shift+z'); await page.waitForTimeout(80); await show('Ctrl+Shift+Z #' + (i + 1)); }
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
