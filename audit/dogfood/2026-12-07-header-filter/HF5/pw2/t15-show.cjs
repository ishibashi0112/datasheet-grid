// <Show> で表を出し入れした後の欄
const { open, counts, filters, filterInput } = require('../pw/lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  const st = async (label) => out.push(`${label}: f=${JSON.stringify(await page.evaluate(() => window.__grid?.getState().filters.columnFilters))} shown=${JSON.stringify(await page.evaluate(() => window.__grid?.getRowCounts()))} fields=${JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.ssg-header-filter-cell')].filter((c) => c.hasAttribute('data-ssg-filter-active') || c.querySelector('input')?.value).map((c) => c.getAttribute('data-ssg-header-filter-key') + '=' + (c.querySelector('input')?.value ?? c.textContent))))} log=${await page.evaluate(() => window.__filtersLog.length)} pre=${await page.locator('#filters-log').textContent()}`);
  const toggle = () => page.locator('header button').filter({ hasText: /表を(隠す|出す)/ }).click();
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.type('佐藤');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: '件数: 3 未満 または 20 以上' }).click();
  await page.waitForTimeout(400);
  await st('隠す前');
  // 打ちかけ(300ms 以内)のまま隠す
  await (await filterInput(page, 'content')).click();
  await page.keyboard.type('冷蔵');
  await toggle();
  await page.waitForTimeout(600);
  await st('打ちかけのまま隠した 600ms 後');
  await toggle();
  await page.waitForTimeout(800);
  await st('出した後');
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.type('鈴木');
  await page.waitForTimeout(500);
  await st('出した後に担当へ 鈴木');
  // ↑ で入れるか
  const hb = await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="count"]').boundingBox();
  out.push('hb=' + JSON.stringify(hb) + ' at=' + await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); const chain = []; let n = e; while (n && chain.length < 6) { chain.push(n.tagName + '.' + (n.className?.toString().split(' ')[0] ?? '')); n = n.parentElement; } return chain.join(' < ') + ' / ' + e?.closest('[data-ssg-col-key]')?.getAttribute('data-ssg-col-key'); }, [hb.x + 30, hb.y + hb.height + 15]));
  await page.mouse.click(hb.x + 30, hb.y + hb.height + 15);
  out.push('click 後 active=' + JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())));
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(200);
  out.push('↑ focus=' + await page.evaluate(() => document.activeElement?.className + ' ' + document.activeElement?.getAttribute('aria-label')) + ' active=' + JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())));
  // フィルター画面を開いたまま隠す
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(600);
  out.push('popover=' + await page.locator('.ssg-filter-popover').count());
  await toggle();
  await page.waitForTimeout(500);
  out.push('隠した後の popover=' + await page.locator('.ssg-filter-popover').count());
  await toggle();
  await page.waitForTimeout(800);
  await st('もう一度出した');
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t15-reshow.png' });
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]')).map((l) => l.split('\n')[0].slice(0, 300)).join('\n'));
  await browser.close();
})();
