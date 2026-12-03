// ページのボタンから openFind({ replace: true })(キーボードで押す)
const { open, activeInfo } = require('./lib.cjs');
const fmt = (a) => a ? `${a.tag} label=${a.label ?? ''} text=${(a.text || '').slice(0, 10)} findbar=${a.inFindBar}` : 'null';
(async () => {
  const { browser, page, logs } = await open({ query: '/?fail=0' });
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); // 置換
  console.log('at', fmt(await activeInfo(page)));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('ページの「置換」→', fmt(await activeInfo(page)), await page.evaluate(() => document.querySelector('main .ssg-find-bar-toggle')?.getAttribute('aria-expanded')));
  await page.keyboard.type('申請');
  await page.waitForTimeout(300);
  // ページのボタンへ戻ってもう一度
  await page.getByRole('button', { name: '置換', exact: true }).first().focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('開いたままもう一度 →', fmt(await activeInfo(page)), await page.evaluate(() => document.querySelector('main .ssg-find-bar-input')?.value));
  // 検索だけのボタン
  await page.getByRole('button', { name: '検索', exact: true }).focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('ページの「検索」(開いたまま)→', fmt(await activeInfo(page)), await page.evaluate(() => document.querySelector('main .ssg-find-bar-toggle')?.getAttribute('aria-expanded')));
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
