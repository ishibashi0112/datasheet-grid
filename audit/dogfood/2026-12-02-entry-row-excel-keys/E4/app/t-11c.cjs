const { open, changes, active, rowsLen, focusInfo, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open({ dsf: 1 });
  const k = page.keyboard;
  const sel = () => page.evaluate(() => JSON.stringify(window.__e4.grid().getSelection()));
  for (let n = 0; n < 7; n++) await k.press('Tab');
  await k.press('ArrowDown'); await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home');
  await k.type('2026-12-21'); await k.press('Tab'); // 下書き
  await k.press('ArrowUp'); // → 下書きは行になるはず
  console.log('rows', await rowsLen(page), 'act', JSON.stringify(await active(page)), 'new', await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row')));
  await k.press('Shift+ArrowDown');
  console.log('Shift+Down sel', await sel(), 'act', JSON.stringify(await active(page)));
  await k.press('Shift+ArrowDown');
  console.log('Shift+Down2 sel', await sel(), 'act', JSON.stringify(await active(page)));
  await page.screenshot({ path: SHOTS + '11d.png' });
  await browser.close();
})();
