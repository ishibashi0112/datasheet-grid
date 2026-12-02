const { open, changes, active, rowsLen, lastRows, focusInfo, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  const st = async (label) => {
    const nr = await page.evaluate(() => [...document.querySelectorAll('[data-ssg-new-row]')].map((r) => r.getAttribute('data-ssg-new-row') + '@' + r.getAttribute('aria-rowindex')).join(','));
    const ed = await page.evaluate(() => { const e = document.querySelector('.ssg-cell-editor, [class*=editor] input, [class*=editor] textarea'); return e ? (e.getAttribute('aria-label') || e.className) : null; });
    console.log(label.padEnd(28), 'active=', JSON.stringify(await active(page)), 'rows=', await rowsLen(page), 'new=', nr, 'focus=', await focusInfo(page), 'editor=', ed);
  };
  // Tab でグリッドへ
  let n = 0;
  for (; n < 20; n++) {
    await k.press('Tab');
    const inGrid = await page.evaluate(() => !!document.activeElement?.closest('.ssg-root'));
    const f = await focusInfo(page);
    if (/ime/.test(f || '')) { break; }
  }
  console.log('Tab presses to reach grid:', n + 1);
  await st('after tab into grid');
  await page.screenshot({ path: SHOTS + '02a-tab-in.png' });
  await k.press('ArrowDown');
  await st('ArrowDown');
  await k.press('Control+End');
  await page.waitForTimeout(200);
  await st('Ctrl+End');
  await page.screenshot({ path: SHOTS + '02b-ctrl-end.png' });
  await k.press('Control+End');
  await page.waitForTimeout(100);
  await st('Ctrl+End again');
  await k.press('ArrowDown');
  await st('ArrowDown');
  await k.press('Home');
  await st('Home');
  await page.screenshot({ path: SHOTS + '02c-home.png' });
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
