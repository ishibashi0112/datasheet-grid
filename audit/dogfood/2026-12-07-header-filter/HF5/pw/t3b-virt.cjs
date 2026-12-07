// 横に長い表: 欄にフォーカスがある列が仮想化で外れたとき
const { open, counts, filters, activeEl, filterInput, activeCell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open('?wide=1');
  const out = [];
  const st = async (label) => {
    const g = await page.evaluate(() => {
      const a = document.activeElement;
      const sc = document.querySelector('.ssg-scroll-container');
      const staff = document.querySelector('.ssg-header-filter-cell[data-ssg-header-filter-key="staff"] input');
      const filterKeys = [...document.querySelectorAll('.ssg-header-filter-cell')].map((c) => c.getAttribute('data-ssg-header-filter-key'));
      return { focus: a ? `${a.tagName}.${a.className.split(' ')[0]} ${a.getAttribute('aria-label') ?? ''} val=${a.value ?? ''}` : null, scrollLeft: sc?.scrollLeft, staffInDom: !!staff, staffVal: staff?.value, filterCells: filterKeys.length, keys: filterKeys.join(',') };
    });
    out.push(`${label}: ${JSON.stringify(g)}`);
  };
  await st('初期');
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.type('佐藤');
  // 300ms 以内に右端へ流す(スクロール位置を直接)
  await page.evaluate(() => { const sc = document.querySelector('.ssg-scroll-container'); sc.scrollLeft = sc.scrollWidth; });
  await page.waitForTimeout(100);
  await st('打った直後に右端へ');
  await page.waitForTimeout(600);
  out.push('600ms 後 filters=' + JSON.stringify((await filters(page)).columnFilters) + ' counts=' + JSON.stringify(await counts(page)));
  await st('600ms 後');
  await page.keyboard.type('X');
  await page.waitForTimeout(600);
  await st('右端で X を打つ');
  out.push('filters=' + JSON.stringify((await filters(page)).columnFilters));
  await page.evaluate(() => { const sc = document.querySelector('.ssg-scroll-container'); sc.scrollLeft = 0; });
  await page.waitForTimeout(400);
  await st('左へ戻す');
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t3b-back.png' });
  // 欄の中で End/Home 等ではなく、Tab で右端の欄へ連続で
  await (await filterInput(page, 'content')).click();
  for (let i = 0; i < 30; i++) { await page.keyboard.press('Tab'); await page.waitForTimeout(60); }
  await st('内容から Tab 30 回');
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t3b-tab30.png' });
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'));
  await browser.close();
})();
