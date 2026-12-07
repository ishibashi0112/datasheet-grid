// 条件のボタン(operators)
const { open, counts, filters, activeEl, filterInput } = require('./lib.cjs');
const { createHandovers } = require('./data.cjs');
const all = createHandovers(20000);
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  const face = (key) => page.evaluate((k) => { const c = document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"]`); return { face: c.querySelector('.ssg-header-filter-operator-face')?.textContent, sel: c.querySelector('select')?.value, input: c.querySelector('input')?.value, tip: c.querySelector('.ssg-header-filter-operator')?.getAttribute('data-ssg-tooltip'), summary: c.querySelector('.ssg-header-filter-summary')?.textContent, active: c.hasAttribute('data-ssg-filter-active') }; }, key);
  const check = async (label, key, fn) => { const c = await counts(page); const exp = all.filter(fn).length; out.push(`${c.shown === exp ? 'OK' : 'NG'} ${label}: shown=${c.shown} exp=${exp} face=${JSON.stringify(await face(key))} f=${JSON.stringify((await filters(page)).columnFilters[key])}`); };
  // 1) 件数: = のまま >=20 を打って離れる
  await (await filterInput(page, 'count')).click();
  await page.keyboard.type('>=20');
  await page.waitForTimeout(450);
  await check('= のまま >=20 (欄の中)', 'count', (r) => r.count !== null && r.count >= 20);
  await page.locator('#memo').click();
  await page.waitForTimeout(200);
  await check('= のまま >=20 → 離れる', 'count', (r) => r.count !== null && r.count >= 20);
  // 2) ボタンで「未満」を選ぶ(値 20 のまま?)
  const sel = page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="count"] select');
  await sel.selectOption('lt');
  await page.waitForTimeout(450);
  await check('ボタン 未満', 'count', (r) => r.count !== null && r.count < 20);
  // 3) 範囲
  await sel.selectOption('between');
  await page.waitForTimeout(300);
  out.push('範囲を選んだ直後 face=' + JSON.stringify(await face('count')) + ' f=' + JSON.stringify((await filters(page)).columnFilters.count));
  await (await filterInput(page, 'count')).click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('10..12');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  await check('範囲 10..12', 'count', (r) => r.count !== null && r.count >= 10 && r.count <= 12);
  // 範囲のボタンで 1 つの値
  await page.keyboard.press('Control+a');
  await page.keyboard.type('15');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  out.push('範囲のボタンで 15 → face=' + JSON.stringify(await face('count')) + ' f=' + JSON.stringify((await filters(page)).columnFilters.count) + ' counts=' + JSON.stringify(await counts(page)));
  // 4) 空白
  await sel.selectOption('blank');
  await page.waitForTimeout(400);
  await check('空白', 'count', (r) => r.count === null);
  await sel.selectOption('notBlank');
  await page.waitForTimeout(400);
  await check('空白でない', 'count', (r) => r.count !== null);
  // 空白 → 等しい に戻す
  await sel.selectOption('eq');
  await page.waitForTimeout(400);
  out.push('空白でない → 等しい face=' + JSON.stringify(await face('count')) + ' f=' + JSON.stringify((await filters(page)).columnFilters.count) + ' counts=' + JSON.stringify(await counts(page)));
  // 5) 内容 textSet: で始まる / で終わる / 空白
  const csel = page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="content"] select');
  out.push('content options=' + JSON.stringify(await csel.evaluate((s) => [...s.options].map((o) => o.value + ':' + o.text))));
  await csel.selectOption('startsWith');
  await (await filterInput(page, 'content')).click();
  await page.keyboard.type('クレーム');
  await page.waitForTimeout(450);
  await check('内容 で始まる クレーム', 'content', (r) => r.content.startsWith('クレーム'));
  await csel.selectOption('endsWith');
  await page.waitForTimeout(450);
  await check('内容 で終わる クレーム → 0?', 'content', (r) => r.content.endsWith('クレーム'));
  await (await filterInput(page, 'content')).fill('');
  await (await filterInput(page, 'content')).click();
  await page.keyboard.type('対応');
  await page.waitForTimeout(450);
  await check('内容 で終わる 対応', 'content', (r) => r.content.endsWith('対応'));
  await csel.selectOption('blank');
  await page.waitForTimeout(450);
  await check('内容 空白', 'content', (r) => r.content === '');
  await csel.selectOption('contains');
  await page.waitForTimeout(450);
  out.push('空白 → 含む face=' + JSON.stringify(await face('content')) + ' f=' + JSON.stringify((await filters(page)).columnFilters.content) + ' counts=' + JSON.stringify(await counts(page)));
  // 6) 担当 text の 等しい
  const ssel = page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="staff"] select');
  await ssel.selectOption('equals');
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.type('佐藤 彩');
  await page.waitForTimeout(450);
  await check('担当 等しい 佐藤 彩', 'staff', (r) => r.staff === '佐藤 彩');
  // 7) 日付 以降 / 範囲 / 等しくない
  const dsel = page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="date"] select');
  out.push('date options=' + JSON.stringify(await dsel.evaluate((s) => [...s.options].map((o) => o.value + ':' + o.text))));
  await (await filterInput(page, 'staff')).fill('');
  await page.waitForTimeout(400);
  await dsel.selectOption({ index: 2 });
  await (await filterInput(page, 'date')).click();
  await page.keyboard.type('12/5');
  await page.waitForTimeout(450);
  await check('日付 (index2) 12/5', 'date', (r) => r.date >= '2026-12-05');
  await page.locator('#memo').click();
  await page.waitForTimeout(200);
  out.push('離れた後 face=' + JSON.stringify(await face('date')));
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t5-ops.png' });
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'));
  await browser.close();
})();
