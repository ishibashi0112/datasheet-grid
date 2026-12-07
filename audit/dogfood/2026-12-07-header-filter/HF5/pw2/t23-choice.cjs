// 選ぶ型(select / set)のボタン
const { open, counts, filters } = require('../pw/lib.cjs');
const { createHandovers } = require('../pw/data.cjs');
const all = createHandovers(20000);
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  const btn = (k) => page.locator(`[data-ssg-header-filter-key="${k}"] .ssg-header-filter-summary`);
  const pop = page.locator('.ssg-filter-popover');
  // 区分(select): 表の 1 行目から ↑ → Enter で開く
  const hb = await page.locator('[data-ssg-header-filter-key="category"]').boundingBox();
  await page.mouse.click(hb.x + 30, hb.y + hb.height + 15);
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(150);
  out.push('↑ focus=' + await page.evaluate(() => document.activeElement?.getAttribute('aria-label') + ' expanded=' + document.activeElement?.getAttribute('aria-expanded')));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);
  out.push('Enter で popover=' + await pop.count() + ' text=' + JSON.stringify((await pop.innerText().catch(() => '')).replace(/\n/g, '|').slice(0, 150)) + ' expanded=' + await btn('category').getAttribute('aria-expanded'));
  // 「事故」を選ぶ
  await pop.locator('select').first().selectOption('事故');
  await page.waitForTimeout(400);
  const ap = pop.getByRole('button', { name: /適用|閉じる/ });
  if (await ap.count()) await ap.first().click();
  await page.waitForTimeout(500);
  out.push(`区分 事故: f=${JSON.stringify((await filters(page)).columnFilters.category ?? null)} shown=${(await counts(page)).shown} exp=${all.filter((r) => r.category === '事故').length} btn=${JSON.stringify(await btn('category').innerText())} focus=${await page.evaluate(() => document.activeElement?.className.split(' ')[0])}`);
  // 店舗(set): ボタンを押して 3 つ外す
  await btn('shop').click();
  await page.waitForTimeout(700);
  for (const s of ['渋谷店', '新宿店', '池袋店']) await pop.getByText(s, { exact: true }).first().click();
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  out.push(`店舗 3 つ外す: f=${JSON.stringify((await filters(page)).columnFilters.shop ?? null)} shown=${(await counts(page)).shown} exp=${all.filter((r) => r.category === '事故' && !['渋谷店', '新宿店', '池袋店'].includes(r.shop)).length} btn=${JSON.stringify(await btn('shop').innerText())}`);
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t23-choice.png', clip: { x: 0, y: 130, width: 700, height: 140 } });
  // × で外す
  await page.locator('[data-ssg-header-filter-key="shop"] .ssg-header-filter-clear').click();
  await page.waitForTimeout(400);
  out.push(`店舗 ×: f=${JSON.stringify((await filters(page)).columnFilters.shop ?? null)} btn=${JSON.stringify(await btn('shop').innerText())}`);
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).map((l) => l.split('\n')[0].slice(0, 200)).join('\n'));
  await browser.close();
})();
