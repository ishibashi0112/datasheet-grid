// 欄も 2 つの条件も使わない表(?hf=0)の見た目と動き: 候補 vs 公開版 1.16.0
const { open, counts, filters, activeCell } = require('../pw/lib.cjs');
const tag = process.env.BASE?.includes('5785') ? '1160' : 'cand';
(async () => {
  const { browser, page, logs } = await open('?hf=0');
  const out = [];
  const fe = () => page.evaluate(() => { const a = document.activeElement; return `${a?.tagName}.${a?.className?.split(' ')[0]} ${a?.getAttribute('aria-label') ?? ''}`; });
  const shot = (n) => page.screenshot({ path: `/tmp/dogfood-hf/HF5/shots/t20-${tag}-${n}.png` });
  await page.mouse.move(5, 790);
  await page.waitForTimeout(1500);
  await shot('0-init');
  const dom = await page.evaluate(() => { const r = document.querySelector('.ssg-root'); return { rows: r.querySelectorAll('[role="row"]').length, rowcount: r.querySelector('[aria-rowcount]')?.getAttribute('aria-rowcount'), firstRowIdx: [...r.querySelectorAll('.ssg-body-row')].slice(0, 2).map((e) => e.getAttribute('aria-rowindex')).join(','), headerRowIdx: [...r.querySelectorAll('[role="row"]')].slice(0, 3).map((e) => e.getAttribute('aria-rowindex') + ':' + e.className.split(' ')[0]).join(','), hdrHeight: Math.round(r.querySelector('.ssg-header-cell').getBoundingClientRect().height), bodyTop: Math.round(r.querySelector('.ssg-body-row').getBoundingClientRect().top) }; });
  out.push('DOM ' + JSON.stringify(dom));
  // 1 行目で ↑ / 表から Tab で外へ
  const hb = await page.locator('.ssg-header-cell[data-ssg-col-key="staff"]').first().boundingBox();
  await page.mouse.click(hb.x + 30, hb.y + hb.height + 15);
  await page.waitForTimeout(150);
  out.push('1 行目を押す: ' + JSON.stringify(await activeCell(page)) + ' ' + await fe());
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(150);
  out.push('↑: ' + JSON.stringify(await activeCell(page)) + ' ' + await fe());
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(600);
  out.push('Alt+↓: ' + await fe() + ' popover=' + (await page.locator('.ssg-filter-popover, [role="menu"]').count()));
  await shot('1-altdown');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  out.push('Esc: ' + await fe());
  // 列メニュー → フィルター… → 数の列で 2 つ目の条件のボタンが出ないこと
  await page.mouse.click(hb.x + 30, hb.y + hb.height + 15);
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Alt+ArrowDown');
  await page.waitForTimeout(600);
  out.push('件数で Alt+↓: ' + await fe() + ' 中身=' + JSON.stringify(await page.evaluate(() => (document.querySelector('.ssg-filter-popover, [role="menu"]')?.innerText ?? '').replace(/\n/g, '|').slice(0, 200))));
  await shot('2-countmenu');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // applyState の数の条件・チップ
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { count: { kind: 'numberSet', condition: { mode: 'comparison', operator: '>=', value: 20 }, set: { values: ['20', '21'] } }, staff: { kind: 'text', value: '佐藤' } } } }));
  await page.waitForTimeout(500);
  out.push('applyState 後: shown=' + (await counts(page)).shown + ' chips=' + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip')].map((c) => c.textContent.trim()))) + ' log=' + JSON.stringify(await page.evaluate(() => window.__filtersLog.map((f) => Object.keys(f.columnFilters).join('+')))));
  await page.mouse.move(5, 790);
  await page.waitForTimeout(1500);
  await shot('3-applied');
  // Tab でグリッドの外へ
  await page.mouse.click(hb.x + 30, hb.y + hb.height + 15 + 36);
  await page.keyboard.press('End');
  await page.keyboard.press('Tab');
  await page.waitForTimeout(150);
  out.push('最終列で Tab: ' + await fe());
  out.push('logs: ' + logs.filter((l) => !l.includes('[vite]')).map((l) => l.split('\n')[0].slice(0, 160)).join(' / '));
  console.log(out.join('\n'));
  await browser.close();
})();
