const { open, changes, active, rowsLen, focusInfo } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  await page.locator('.ssg-shell').focus();
  await k.press('ArrowDown'); await k.press('ArrowDown'); await k.press('ArrowDown'); await k.press('ArrowDown');
  await k.press('Shift+Space'); await k.press('Shift+ArrowDown');
  console.log('sel', await page.evaluate(() => JSON.stringify(window.__e4.grid().getSelection())));
  let n = 0;
  for (; n < 10; n++) { await k.press('Shift+Tab'); const f = await page.evaluate(() => document.activeElement.textContent); if (f === '選んだ行を消す') break; }
  console.log('Shift+Tab x', n + 1, 'sel still', await page.evaluate(() => JSON.stringify(window.__e4.grid().getSelection())));
  await k.press('Enter');
  await page.waitForTimeout(200);
  const c = await changes(page);
  console.log('rows', await rowsLen(page), 'removed', JSON.stringify(c.removed.map((r) => r.key)), 'focus', await focusInfo(page));
  // グリッドへ戻って Ctrl+Z
  for (n = 0; n < 10; n++) { await k.press('Tab'); if ((await focusInfo(page)).includes('ime')) break; }
  console.log('back in grid act', JSON.stringify(await active(page)));
  await k.press('Control+z');
  await page.waitForTimeout(100);
  const c2 = await changes(page);
  console.log('after undo rows', await rowsLen(page), 'removed', JSON.stringify(c2.removed.map((r) => r.key)));
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
