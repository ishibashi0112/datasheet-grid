// 右クリックメニューの取り消し: 変更のセル・追加の行・削除の行・削除の行をまたぐ範囲
const { open, shot, sleep } = require('./lib.cjs');
const waitBar = (page, re) => page.waitForFunction((src) => new RegExp(src).test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), re, { polling: 'raf', timeout: 60000 });
const bar = (page) => page.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.textContent);
const cellOf = (page, key, col) => page.locator(`.ssg-body-row[data-row-key="${key}"] [data-ssg-col-key="${col}"]`);
const menu = (page) => page.evaluate(() => [...document.querySelectorAll('[role="menuitem"], [role="separator"]')].map((m) => m.textContent || '—'));
(async () => {
  const { browser, page, logs } = await open({ query: '?initial=imported&deco=200' });
  await waitBar(page, '追加 4');
  await sleep(800);
  await page.evaluate(() => window.__app.grid().scrollToRow(246, { align: 'start' }));
  await sleep(500);
  // 削除の行を右クリック
  await cellOf(page, 'P000254', 'name').click({ button: 'right' });
  await sleep(400);
  console.log('removed row menu:', JSON.stringify(await menu(page)));
  await shot(page, '14-menu-removed');
  await page.keyboard.press('Escape'); await sleep(200);
  // 行番号(削除の行)を右クリック
  await page.locator('.ssg-body-row[data-row-key="P000254"] .ssg-row-header-cell').click({ button: 'right' });
  await sleep(400);
  console.log('removed row header menu:', JSON.stringify(await menu(page)));
  await page.keyboard.press('Escape'); await sleep(200);
  // 削除の行をまたぐ範囲 P000253..P000255 を選んで右クリック
  const a = await cellOf(page, 'P000253', 'name').boundingBox();
  const b = await cellOf(page, 'P000255', 'spec').boundingBox();
  await page.mouse.move(a.x + 10, a.y + 10); await page.mouse.down(); await page.mouse.move(b.x + 10, b.y + 10, { steps: 6 }); await page.mouse.up();
  await cellOf(page, 'P000255', 'name').click({ button: 'right' });
  await sleep(400);
  const m = await menu(page);
  console.log('range over removed menu:', JSON.stringify(m));
  const item = page.locator('[role="menuitem"]', { hasText: '選択範囲の変更を取り消す' });
  if (await item.count()) { await item.click(); await sleep(500); console.log('after revert selection:', await bar(page), 'P000254 back?', await page.evaluate(() => window.__app.rows().some((r) => r.code === 'P000254'))); }
  else await page.keyboard.press('Escape');
  // 追加の行
  await page.evaluate(() => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex('P000407-N1'), { align: 'center' }); });
  await sleep(500);
  await cellOf(page, 'P000407-N1', 'name').click({ button: 'right' });
  await sleep(400);
  console.log('added row menu:', JSON.stringify(await menu(page)));
  await shot(page, '14-menu-added');
  await page.keyboard.press('Escape');
  // 変更のセル
  await page.evaluate(() => { const g = window.__app.grid(); g.scrollToRow(g.getViewRowIndex('P000013'), { align: 'center' }); });
  await sleep(500);
  await cellOf(page, 'P000013', 'price').click({ button: 'right' });
  await sleep(400);
  console.log('changed cell menu:', JSON.stringify(await menu(page)));
  const rc = page.locator('[role="menuitem"]', { hasText: 'この行の変更を取り消す' });
  if (await rc.count()) { await rc.click(); await sleep(400); console.log('after revert row:', await bar(page)); }
  console.log(logs.filter((l) => !/DevTools/.test(l)).join('\n'));
  await browser.close();
})();
