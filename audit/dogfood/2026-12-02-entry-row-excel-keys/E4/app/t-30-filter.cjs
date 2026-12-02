const { open, changes, active, rowsLen, focusInfo, SHOTS } = require('./t-common.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const k = page.keyboard;
  const nr = () => page.evaluate(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'));
  const bar = () => page.evaluate(() => [...document.querySelectorAll('.ssg-root .ssg-bar-chip, .ssg-root [class*=bottom] span')].map((e) => e.textContent).filter(Boolean).slice(0, 6).join(' | '));
  // 全体フィルターで「佐藤」に絞る(Tab で入力欄へ)
  const input = page.getByLabel('グローバルフィルター');
  await input.focus();
  await k.type('佐藤');
  await page.waitForTimeout(600);
  console.log('filtered bar', await bar());
  await k.press('Tab');
  console.log('focus', await focusInfo(page));
  await k.press('ArrowDown'); await k.press('Control+End'); await k.press('ArrowDown'); await k.press('Home');
  console.log('act', JSON.stringify(await active(page)), 'nr', await nr());
  await k.type('2026-12-26'); await k.press('Tab');
  await k.press('F2'); await k.press('ArrowDown'); await k.press('Enter'); // 社員: 1 つ下 = 鈴木?
  await page.waitForTimeout(200);
  console.log('after add rows', await rowsLen(page), 'nr', await nr(), 'act', JSON.stringify(await active(page)), 'bar', await bar());
  const c = await changes(page);
  console.log('added', JSON.stringify(c.added.map((a) => [a.row.date, a.row.employee])));
  // 佐藤で足す
  await k.press('Home'); await k.type('2026-12-27'); await k.press('Tab'); await k.press('F2'); await k.press('Home'); await k.press('Enter');
  await page.waitForTimeout(200);
  console.log('after add 2 rows', await rowsLen(page), 'act', JSON.stringify(await active(page)), 'bar', await bar());
  await page.screenshot({ path: SHOTS + '30-filtered-add.png' });
  const vis = await page.evaluate(() => { const g = window.__e4.grid(); return g.getChanges().added.map((a) => g.getViewRowIndex(a.rowKey)); });
  console.log('view idx of added', JSON.stringify(vis));
  await browser.close();
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
})();
