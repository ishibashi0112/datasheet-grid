const { open, changes, active, rowsLen } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  const brief = async (l) => { const c = await changes(page); console.log(l.padEnd(20), `rows=${await rowsLen(page)} added=${c.addedCount} upd=${c.rowCount}/${c.cellCount} removed=${c.removedCount} row5=${await page.evaluate(() => window.__e4.rows().findIndex((r) => r.id === 'att-000005'))}`); };
  await page.locator('.ssg-body-row[aria-rowindex="6"] .ssg-body-cell').nth(2).click();
  await k.type('07:07'); await k.press('Enter'); // 行 6 を直す
  await k.press('ArrowUp'); await k.press('ArrowUp'); await k.press('Shift+Space'); // 行 5
  await page.getByRole('button', { name: '選んだ行を消す' }).click();
  await page.locator('.ssg-shell').focus();
  await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home');
  await k.type('2026-12-28'); await k.press('Enter');
  await brief('before revert');
  await page.getByRole('button', { name: 'すべて取り消す' }).click();
  await page.waitForTimeout(200);
  await brief('after revert');
  await page.locator('.ssg-shell').focus();
  await k.press('Control+z');
  await page.waitForTimeout(200);
  await brief('Ctrl+Z');
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
