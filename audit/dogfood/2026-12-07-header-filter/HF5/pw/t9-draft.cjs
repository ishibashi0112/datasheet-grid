// 打ちかけの欄と外からの applyState
const { open, counts, filters, filterInput } = require('./lib.cjs');
const { createHandovers } = require('./data.cjs');
const all = createHandovers(20000);
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  const val = async (k) => page.evaluate((k) => { const c = document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"]`); const i = c.querySelector('input'); return i ? `input:${i.value}${i.className.includes('invalid') ? '(赤)' : ''}` : `summary:${c.querySelector('.ssg-header-filter-summary')?.textContent}`; }, k);
  const mark = (m) => page.evaluate((m) => console.log('MARK ' + m), m);
  // A: 打ちかけ(有効な式)を 300ms 以内に外から applyState
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.type('鈴木');
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { staff: { kind: 'text', value: '田中' }, count: { kind: 'numberSet', condition: { mode: 'comparison', operator: '>=', value: 25 }, set: null } } } }));
  await page.waitForTimeout(50);
  out.push(`A 直後: staff=${await val('staff')} count=${await val('count')} f.staff=${JSON.stringify((await filters(page)).columnFilters.staff)} shown=${(await counts(page)).shown}`);
  await page.waitForTimeout(600);
  out.push(`A 600ms 後: staff=${await val('staff')} f.staff=${JSON.stringify((await filters(page)).columnFilters.staff)} shown=${(await counts(page)).shown} focus=${await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))}`);
  await page.locator('#memo').click();
  await page.waitForTimeout(200);
  out.push(`A 離れた後: staff=${await val('staff')} f.staff=${JSON.stringify((await filters(page)).columnFilters.staff)}`);
  await mark('A done');
  // B: 打ちかけ(読めない式)のまま、外から applyState
  await (await filterInput(page, 'count')).click();
  await page.keyboard.press('Control+a');
  await page.keyboard.type('>>');
  await page.waitForTimeout(400);
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { count: { kind: 'numberSet', condition: { mode: 'comparison', operator: '<', value: 3 }, set: null, second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 20 } } } } } }));
  await page.waitForTimeout(300);
  out.push(`B 打ちかけ(読めない)で 2 つ目の条件を入れる: count=${await val('count')} f.count=${JSON.stringify((await filters(page)).columnFilters.count)} shown=${(await counts(page)).shown} focus=${await page.evaluate(() => `${document.activeElement?.className} ${document.activeElement?.getAttribute('aria-label')}`)}`);
  await page.keyboard.type('1');
  await page.waitForTimeout(500);
  out.push(`B 続けて 1 を打つ: count=${await val('count')} f.count=${JSON.stringify((await filters(page)).columnFilters.count)} focus=${await page.evaluate(() => `${document.activeElement?.className}`)}`);
  await page.locator('#memo').click();
  await page.waitForTimeout(200);
  out.push(`B 離れた後: count=${await val('count')} f.count=${JSON.stringify((await filters(page)).columnFilters.count)}`);
  await mark('B done');
  // C: 有効な打ちかけ(5)のまま 2 つ目の条件を applyState → 300ms 後に打ちかけが上書きする?
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: {} } }));
  await page.waitForTimeout(300);
  await (await filterInput(page, 'count')).click();
  await page.keyboard.type('5');
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { count: { kind: 'numberSet', condition: { mode: 'comparison', operator: '<', value: 3 }, set: null, second: { join: 'or', condition: { mode: 'comparison', operator: '>=', value: 20 } } } } } }));
  await page.waitForTimeout(50);
  out.push(`C 直後: count=${await val('count')} f.count=${JSON.stringify((await filters(page)).columnFilters.count)}`);
  await page.waitForTimeout(600);
  out.push(`C 600ms 後: count=${await val('count')} f.count=${JSON.stringify((await filters(page)).columnFilters.count)} shown=${(await counts(page)).shown} focus=${await page.evaluate(() => `${document.activeElement?.className}`)}`);
  await mark('C done');
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]')).map((l) => l.split('\n')[0].slice(0, 220)).join('\n'));
  await browser.close();
})();
