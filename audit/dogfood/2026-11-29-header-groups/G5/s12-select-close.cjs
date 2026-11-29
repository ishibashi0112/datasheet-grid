// 選択したまま別のグループを開閉したとき、選択がどの列に付くか
const { open, shot, box } = require('./lib.cjs');
const resetOnce = () => {
  if (!sessionStorage.getItem('x')) {
    localStorage.removeItem('g5-schedule-state');
    sessionStorage.setItem('x', '1');
  }
};
const selectedKeys = (page) =>
  page.evaluate(() => {
    const keys = new Set();
    document.querySelectorAll('.ssg-body-cell[aria-selected="true"]').forEach((c) => keys.add(c.dataset.ssgColKey));
    const bar = document.querySelector('.ssg-root').textContent.match(/範囲\s*\S+/)?.[0];
    return `${bar} keys=${[...keys].join(',')}`;
  });
(async () => {
  const { browser, page, logs } = await open({ init: resetOnce });
  const sc = await box(page, '.ssg-scroll-container');
  await page.mouse.move(sc.x + 900, sc.y + 300);
  await page.mouse.wheel(700, 0);
  await page.waitForTimeout(500);
  // 2 月のグループの見出しを押す
  const feb = await box(page, '.ssg-col-group-cell[data-ssg-col-group="feb"] .ssg-col-group-title');
  await page.mouse.click(feb.x + 5, feb.y + feb.height / 2);
  await page.waitForTimeout(300);
  console.log('select feb:', await selectedKeys(page));
  await shot(page, '12-feb-selected');
  // アプリのボタン「2027年1月を開閉」で 1 月を閉じる
  await page.click('text=2027年1月を開閉');
  await page.waitForTimeout(700);
  console.log('after closing jan (app button):', await selectedKeys(page));
  await shot(page, '12-after-close-jan');
  // 1 月を開き直す
  await page.click('text=2027年1月を開閉');
  await page.waitForTimeout(700);
  console.log('after reopening jan:', await selectedKeys(page));
  // 1 セルを選んでから左のグループを閉じる → アクティブセルの列
  const cellX = feb.x + 20;
  await page.mouse.click(cellX, sc.y + 300);
  await page.waitForTimeout(300);
  console.log('active before:', await page.textContent('[data-testid=active]'));
  await page.click('text=2027年1月を開閉');
  await page.waitForTimeout(700);
  console.log('active after closing jan:', await page.textContent('[data-testid=active]'), await selectedKeys(page));
  await shot(page, '12-active-after-close');
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
