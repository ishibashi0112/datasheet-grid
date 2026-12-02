const { open, changes, active, rowsLen, focusInfo, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  await page.evaluate(() => window.addEventListener('keydown', (e) => { if (e.ctrlKey) setTimeout(() => console.log('keydown', e.key, 'prevented=' + e.defaultPrevented), 0); }, true));
  const sel = () => page.evaluate(() => JSON.stringify(window.__e4.grid().getSelection()));
  const draftCells = () => page.evaluate(() => [...document.querySelectorAll('[data-ssg-new-row]')].flatMap((r) => [...r.querySelectorAll('.ssg-body-cell')].map((c) => c.textContent.trim())).join('|'));
  for (let n = 0; n < 7; n++) await k.press('Tab');
  await k.press('ArrowDown'); await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home'); await k.press('Tab');
  console.log('act', JSON.stringify(await active(page)), 'new', await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row')));
  await k.press('Control+d');
  await page.waitForTimeout(100);
  console.log('A empty new row Ctrl+D: rows', await rowsLen(page), 'new', await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row')), 'cells', await draftCells());
  await k.press('Control+r');
  await page.waitForTimeout(100);
  console.log('B empty new row Ctrl+R: rows', await rowsLen(page), 'new', await page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row')), 'cells', await draftCells());
  // 下書きにしてから
  await k.press('Home'); await k.type('2026-12-21'); await k.press('Tab');
  await k.press('Control+d');
  await page.waitForTimeout(100);
  console.log('C draft Ctrl+D: rows', await rowsLen(page), 'cells', await draftCells());
  // 最後のデータ行から入力行まで Shift+↑ で
  await k.press('Shift+ArrowUp');
  console.log('D sel after Shift+Up from new row', await sel(), JSON.stringify(await active(page)));
  await k.press('Control+d');
  await page.waitForTimeout(100);
  console.log('D Ctrl+D: rows', await rowsLen(page), 'cells', await draftCells(), 'last', JSON.stringify(await page.evaluate(() => window.__e4.rows().slice(-1)[0].employee)));
  // 最後のデータ行から Shift+↓ で入力行へ
  await k.press('ArrowUp');
  await k.press('Shift+ArrowDown');
  console.log('E sel after Shift+Down from last row', await sel(), JSON.stringify(await active(page)));
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
