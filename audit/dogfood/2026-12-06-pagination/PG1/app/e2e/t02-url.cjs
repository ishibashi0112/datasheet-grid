const { open, waitLoaded, pageInfo, SHOTS } = require('./lib.cjs');
const firstLast = (page) => page.evaluate(() => {
  const rows = [...document.querySelectorAll('[data-pane="left"][role="row"][data-row-key]')];
  const nums = rows.map((r) => ({ idx: Number(r.getAttribute('aria-rowindex')), num: r.querySelector('[role="rowheader"]')?.textContent, key: r.getAttribute('data-row-key') }));
  nums.sort((a, b) => a.idx - b.idx);
  return { first: nums[0], last: nums[nums.length - 1], count: nums.length, pagerRange: document.querySelector('.ssg-pager-range')?.textContent, current: document.querySelector('.ssg-pager [aria-current="page"]')?.textContent };
});
const state = (page) => page.evaluate(() => ({ url: location.search, pc: window.__pg1.log.pageChanges.map((p) => `${p.page}/${p.pageSize}`), sc: window.__pg1.log.stateChanges.length, hist: history.length }));
(async () => {
  const { browser, page, logs } = await open();
  // 1) ?page=3&size=100 で開く
  await page.goto('http://localhost:5681/?page=3&size=100');
  await page.waitForSelector('.ssg-root');
  await page.waitForTimeout(300);
  console.log('loading中 info', JSON.stringify(await pageInfo(page)), JSON.stringify(await firstLast(page)));
  await waitLoaded(page);
  console.log('1) 読込後 info', JSON.stringify(await pageInfo(page)), JSON.stringify(await firstLast(page)), JSON.stringify(await state(page)));
  await page.screenshot({ path: SHOTS + '03-url-page3.png' });
  // 2) 次のページ
  await page.click('.ssg-pager--bar .ssg-pager-button--next');
  await page.waitForTimeout(300);
  console.log('2) next', JSON.stringify(await pageInfo(page)), JSON.stringify(await firstLast(page)), JSON.stringify(await state(page)));
  // 3) ページ 1 のボタン
  await page.click('.ssg-pager--bar button[aria-label="ページ 1"]');
  await page.waitForTimeout(300);
  console.log('3) p1', JSON.stringify(await pageInfo(page)), JSON.stringify(await firstLast(page)), JSON.stringify(await state(page)));
  // 4) 戻る
  await page.goBack();
  await page.waitForTimeout(400);
  console.log('4) back', JSON.stringify(await pageInfo(page)), JSON.stringify(await firstLast(page)), JSON.stringify(await state(page)));
  await page.goBack();
  await page.waitForTimeout(400);
  console.log('5) back2', JSON.stringify(await pageInfo(page)), JSON.stringify(await firstLast(page)), JSON.stringify(await state(page)));
  await page.goForward();
  await page.waitForTimeout(400);
  console.log('6) fwd', JSON.stringify(await pageInfo(page)), JSON.stringify(await firstLast(page)), JSON.stringify(await state(page)));
  // 7) 表示件数を 20 に
  await page.selectOption('.ssg-pager--bar .ssg-pager-size-select', '20');
  await page.waitForTimeout(400);
  console.log('7) size20', JSON.stringify(await pageInfo(page)), JSON.stringify(await firstLast(page)), JSON.stringify(await state(page)));
  await page.goBack();
  await page.waitForTimeout(400);
  console.log('8) back(size)', JSON.stringify(await pageInfo(page)), JSON.stringify(await firstLast(page)), JSON.stringify(await state(page)));
  // 9) 範囲外のページ
  await page.goto('http://localhost:5681/?page=999&size=50');
  await waitLoaded(page);
  console.log('9) page=999', JSON.stringify(await pageInfo(page)), JSON.stringify(await firstLast(page)), JSON.stringify(await state(page)));
  // 10) 開き直し(リロード)
  await page.goto('http://localhost:5681/?page=7&size=20');
  await waitLoaded(page);
  console.log('10) page=7 size=20', JSON.stringify(await pageInfo(page)), JSON.stringify(await firstLast(page)), JSON.stringify(await state(page)));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
