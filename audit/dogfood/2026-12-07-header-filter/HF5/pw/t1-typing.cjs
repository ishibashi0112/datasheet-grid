// 欄に打つ: 文字・数の式・範囲・全角・日付の式・読めない式。行の数を自分で数えた数と比べる
const { open, counts, filters, activeEl, filterInput } = require('./lib.cjs');
const { createHandovers } = require('./data.cjs');
const all = createHandovers(20000);
const norm = (s) => String(s ?? '').toLowerCase();
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const res = [];
  const check = async (label, expectFn) => {
    const c = await counts(page);
    const f = await filters(page);
    const exp = all.filter(expectFn).length;
    res.push(`${c.shown === exp ? 'OK ' : 'NG '} ${label}: shown=${c.shown} expected=${exp} filters=${JSON.stringify(f.columnFilters)}`);
  };
  const typeInto = async (key, text, { enter = false, wait = 500 } = {}) => {
    const inp = await filterInput(page, key);
    await inp.click();
    await page.keyboard.press('Control+a');
    await page.keyboard.press('Backspace');
    await page.keyboard.type(text, { delay: 30 });
    if (enter) await page.keyboard.press('Enter');
    await page.waitForTimeout(wait);
  };
  // 担当: 文字
  await typeInto('staff', '佐藤');
  await check('担当 含む 佐藤', (r) => r.staff.includes('佐藤'));
  await typeInto('staff', '');
  await check('担当 空', () => true);
  // 件数: operator=「=」既定で 10
  await typeInto('count', '10');
  await check('件数 = 10', (r) => r.count === 10);
  // 件数: 式 >20(条件のボタンがある欄に式を打つと?)
  await typeInto('count', '>20');
  await check('件数 >20 (ボタンのある欄に式)', (r) => r.count !== null && r.count > 20);
  await typeInto('count', '10..12');
  await check('件数 10..12', (r) => r.count !== null && r.count >= 10 && r.count <= 12);
  await typeInto('count', '５');
  await check('件数 全角 ５', (r) => r.count === 5);
  await typeInto('count', 'abc');
  const invalid = await page.evaluate(() => { const i = document.querySelector('[data-ssg-header-filter-key="count"] .ssg-header-filter-input'); return { cls: i.className, aria: i.getAttribute('aria-invalid'), tip: i.closest('.ssg-header-filter-cell')?.querySelector('[data-ssg-tooltip]')?.getAttribute('data-ssg-tooltip') }; });
  res.push('invalid abc: ' + JSON.stringify(invalid));
  await check('件数 abc → 前の条件のまま(５)', (r) => r.count === 5);
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t1-invalid.png' });
  // 離れると前の書き方に戻る
  await page.locator('#memo').click();
  await page.waitForTimeout(200);
  const after = await (await filterInput(page, 'count')).inputValue();
  res.push('離れた後の件数の欄: ' + JSON.stringify(after));
  await typeInto('count', '');
  // 日付 dateSet with operators. 既定 等しい
  await typeInto('date', '12/1');
  await check('日付 = 12/1', (r) => r.date === '2026-12-01');
  await typeInto('date', '>=12/1');
  await check('日付 >=12/1 (ボタンのある欄に式)', (r) => r.date >= '2026-12-01');
  await typeInto('date', '11/1..11/30');
  await check('日付 11/1..11/30', (r) => r.date >= '2026-11-01' && r.date <= '2026-11-30');
  await typeInto('date', '');
  // 気温: 小数
  await typeInto('temperature', '>=29.5');
  await check('気温 >=29.5', (r) => r.temperature >= 29.5);
  await typeInto('temperature', '');
  // 来客数: 3 桁区切り (formatter numberFormatter)
  await typeInto('visitors', '1,000..1,010', { enter: true, wait: 100 });
  await check('来客数 1,000..1,010 + Enter (100ms 後)', (r) => r.visitors >= 1000 && r.visitors <= 1010);
  await typeInto('visitors', '');
  // 内容 textSet 含む
  await typeInto('content', '冷蔵');
  await check('内容 含む 冷蔵', (r) => r.content.includes('冷蔵'));
  await typeInto('content', '');
  // 更新日時 date 部分一致
  await typeInto('updatedAt', '2026-12-0');
  await check('更新日時 含む 2026-12-0', (r) => r.updatedAt.includes('2026-12-0'));
  await typeInto('updatedAt', '');
  // 備考 text 含む
  await typeInto('note', '要確認');
  await check('備考 含む 要確認', (r) => r.note.includes('要確認'));
  await typeInto('note', '');
  console.log(res.join('\n'));
  console.log('--- logs');
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n'));
  await browser.close();
})();
