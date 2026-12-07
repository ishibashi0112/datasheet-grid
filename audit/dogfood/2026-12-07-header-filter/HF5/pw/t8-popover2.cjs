// フィルター画面の 2 つ目の条件(本物の操作)・チップ・ツールパネル・表示の保存と呼び出し
const { open, counts, filters, filterInput } = require('./lib.cjs');
const { createHandovers } = require('./data.cjs');
const all = createHandovers(20000);
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || '');
  const out = [];
  const applyPop = async () => { const b = pop().getByRole('button', { name: '適用' }); if (await b.count()) await b.click(); else { await page.waitForTimeout(500); const c = pop().getByRole('button', { name: '閉じる' }); if (await c.count()) await c.click(); } };
  const pop = () => page.locator('.ssg-filter-popover');
  const chips = () => page.evaluate(() => [...document.querySelectorAll('[class*="chip-bar"] [class*="chip"], .ssg-filter-chip')].map((c) => c.textContent.trim()).filter(Boolean));
  const cellText = (k) => page.evaluate((k) => document.querySelector(`.ssg-header-filter-cell[data-ssg-header-filter-key="${k}"]`).innerText.replace(/\n/g, '⏎').slice(0, 60), k);
  // 件数の欄から Alt+↓
  await (await filterInput(page, 'count')).click();
  await page.keyboard.press('Alt+ArrowDown');
  await pop().waitFor();
  await page.waitForTimeout(300);
  const selects = pop().locator('select');
  out.push('popover selects=' + await selects.count());
  // 1 つ目: 未満 3
  await selects.first().selectOption({ label: '未満' });
  await pop().locator('input[type="text"], input:not([type])').first().fill('3');
  // ＋ 条件を追加
  await pop().getByText('＋ 条件を追加').click();
  await page.waitForTimeout(200);
  await pop().getByText('または(OR)').click();
  const sel2 = pop().locator('select').nth(1);
  await sel2.selectOption({ label: '以上' });
  const inputs = pop().locator('.ssg-filter-input');
  out.push('popover inputs=' + await inputs.count());
  await inputs.nth(1).click();
  await page.keyboard.type('20');
  out.push('count popover buttons=' + JSON.stringify(await pop().locator('button').allInnerTexts()));
  await applyPop();
  await page.waitForTimeout(500);
  const exp = all.filter((r) => r.count !== null && (r.count < 3 || r.count >= 20)).length;
  out.push(`適用後 shown=${(await counts(page)).shown} exp=${exp} f=${JSON.stringify((await filters(page)).columnFilters.count ?? null)} popoverOpen=${await pop().count()}`);
  out.push('欄=' + await cellText('count'));
  out.push('chips=' + JSON.stringify(await chips()));
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t8-after-apply.png' });
  if (await pop().count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  // 担当: で始まる 佐藤 または で終わる 彩
  const staffBox = await page.locator('.ssg-header-filter-cell[data-ssg-header-filter-key="staff"]').boundingBox();
  await (await filterInput(page, 'staff')).click();
  await page.keyboard.press('Alt+ArrowDown');
  await pop().waitFor();
  await page.waitForTimeout(300);
  await pop().locator('select').first().selectOption({ label: 'で始まる' });
  await pop().locator('.ssg-filter-input').first().fill('佐藤');
  await pop().getByText('＋ 条件を追加').click();
  await pop().getByText('または(OR)').click();
  await pop().locator('select').nth(1).selectOption({ label: 'で終わる' });
  await pop().locator('.ssg-filter-input').nth(1).fill('彩');
  await applyPop();
  await page.waitForTimeout(500);
  const exp2 = all.filter((r) => (r.count !== null && (r.count < 3 || r.count >= 20)) && (r.staff.startsWith('佐藤') || r.staff.endsWith('彩'))).length;
  out.push(`担当 適用後 shown=${(await counts(page)).shown} exp=${exp2} f=${JSON.stringify((await filters(page)).columnFilters.staff ?? null)}`);
  out.push('担当 欄=' + await cellText('staff'));
  out.push('chips=' + JSON.stringify(await chips()));
  if (await pop().count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  // 内容 textSet: 1 つ目を空にして 2 つ目だけ
  await (await filterInput(page, 'content')).click();
  await page.keyboard.press('Alt+ArrowDown');
  await pop().waitFor();
  await page.waitForTimeout(300);
  await pop().getByText('＋ 条件を追加').click();
  await pop().locator('select').nth(1).selectOption({ label: 'を含む' }).catch(() => {});
  await pop().locator('.ssg-filter-input').nth(1).fill('冷蔵');
  await applyPop();
  await page.waitForTimeout(500);
  out.push(`内容 2 つ目だけ: f=${JSON.stringify((await filters(page)).columnFilters.content ?? null)} 欄=${await cellText('content')}`);
  if (await pop().count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  // ツールパネル(上部バーの 絞り込み の要約)
  await page.getByText(/絞り込み: \d 列/).first().click();
  await page.waitForTimeout(800);
  const tp = await page.evaluate(() => { const d = document.querySelector('[role="dialog"][aria-label="ツールパネル"]'); return d ? d.innerText.replace(/\n/g, ' ⏎ ').slice(0, 600) : null; });
  out.push('ツールパネル=' + tp);
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t8-toolpanel.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // 表示を保存 → 外す → 呼び出す
  const before = (await filters(page)).columnFilters;
  await page.getByRole('button', { name: '表示を保存' }).click();
  await page.getByRole('button', { name: '条件をすべて外す' }).click();
  await page.waitForTimeout(500);
  out.push('外した後 shown=' + (await counts(page)).shown + ' 欄 count=' + await cellText('count') + ' staff=' + await cellText('staff'));
  // 欄に打ちかけ(読めない式)のまま呼び出す
  await (await filterInput(page, 'count')).click();
  await page.keyboard.type('>>');
  await page.waitForTimeout(400);
  // 打ちかけのまま、ボタンを押す(フォーカスがボタンへ移る = blur)
  await page.getByRole('button', { name: '表示を呼び出す' }).click();
  await page.waitForTimeout(600);
  const after = (await filters(page)).columnFilters;
  out.push('呼び出し後 same=' + (JSON.stringify(before) === JSON.stringify(after)) + ' shown=' + (await counts(page)).shown + ' 欄 count=' + await cellText('count') + ' staff=' + await cellText('staff') + ' content=' + await cellText('content'));
  if (JSON.stringify(before) !== JSON.stringify(after)) out.push('before=' + JSON.stringify(before) + '\nafter=' + JSON.stringify(after));
  await page.screenshot({ path: '/tmp/dogfood-hf/HF5/shots/t8-restored.png' });
  console.log(out.join('\n'));
  console.log(logs.filter((l) => !l.includes('[vite]')).map((l) => l.split('\n')[0].slice(0, 220)).join('\n'));
  await browser.close();
})();
