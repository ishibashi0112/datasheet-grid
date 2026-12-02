const { open, changes, active, rowsLen, focusInfo, SHOTS } = require('./t-common.cjs');
const skip = process.argv[2] || '';
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  await page.evaluate(() => { document.addEventListener('paste', (e) => console.log('paste event target=' + e.target.className + ' data=' + JSON.stringify(e.clipboardData.getData('text/plain')).slice(0, 40)), true); document.addEventListener('cut', (e) => console.log('cut event'), true); });
  await page.locator('.ssg-shell').focus();
  await k.press('ArrowDown'); await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home');
  await k.press('ArrowRight'); await k.press('ArrowRight');
  if (!skip.includes('f2')) { await k.press('F2'); await k.press('Escape'); await k.press('F2'); await k.press('Enter'); await k.press('ArrowUp'); await k.press('ArrowDown'); await k.press('F2'); await k.press('Escape'); }
  if (!skip.includes('ce')) { await k.type('10:00'); await k.press('Control+Enter'); await page.waitForTimeout(100); await k.press('Escape'); await page.waitForTimeout(100); }
  if (!skip.includes('range')) { await k.press('ArrowUp'); await k.press('Shift+ArrowDown'); }
  await page.evaluate(() => window.__e4.grid().scrollToRow(1, { align: 'center' }));
  await page.waitForTimeout(150);
  await page.locator('.ssg-body-row[aria-rowindex="3"] .ssg-body-cell').nth(2).click();
  console.log('clicked act', JSON.stringify(await active(page)), await focusInfo(page));
  await k.press('Shift+Space'); await k.press('Control+x');
  await page.waitForTimeout(100);
  console.log('clip', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())).slice(0, 50), 'sel', await page.evaluate(() => JSON.stringify(window.__e4.grid().getSelection())));
  await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home');
  console.log('act', JSON.stringify(await active(page)), await focusInfo(page));
  await k.press('Control+v');
  await page.waitForTimeout(200);
  console.log('after paste rows', await rowsLen(page), 'src', JSON.stringify(await page.evaluate(() => window.__e4.rows()[1].clockIn)));
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
