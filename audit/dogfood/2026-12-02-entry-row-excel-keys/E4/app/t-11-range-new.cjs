const { open, changes, active, rowsLen, focusInfo, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open({ dsf: 2 });
  const k = page.keyboard;
  const sel = () => page.evaluate(() => JSON.stringify(window.__e4.grid().getSelection()));
  const bar = () => page.evaluate(() => document.querySelector('.ssg-bottom-bar, .ssg-bar--bottom, [class*=bottom]')?.textContent);
  for (let n = 0; n < 7; n++) await k.press('Tab');
  await k.press('ArrowDown'); await k.press('Control+End'); await k.press('Home');
  await k.press('Shift+ArrowUp'); await k.press('Shift+ArrowRight'); // 1998..1999 × 0..1
  await k.press('Shift+ArrowDown'); await k.press('Shift+ArrowDown'); // 1999?..2000?
  console.log('sel', await sel(), 'act', JSON.stringify(await active(page)));
  console.log('bar', await bar());
  await page.screenshot({ path: SHOTS + '11a-range-into-new.png', clip: { x: 50, y: 440, width: 700, height: 280 } });
  await k.press('Control+c');
  await page.waitForTimeout(100);
  console.log('copied', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  await k.press('Delete');
  await page.waitForTimeout(100);
  console.log('after Delete rows', await rowsLen(page), JSON.stringify(await page.evaluate(() => window.__e4.rows().slice(-2).map((r) => [r.date, r.employee]))), 'new', await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row')));
  await k.press('Control+z');
  // Ctrl+A
  await k.press('Control+a');
  console.log('Ctrl+A sel', await sel());
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
