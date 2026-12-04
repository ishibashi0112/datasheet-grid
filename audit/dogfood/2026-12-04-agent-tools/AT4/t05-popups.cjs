const { open, save } = require('./lib.cjs');
const results = [];
function rec(step, data) { results.push({ step, ...data }); console.log(step, JSON.stringify(data)); }
(async () => {
  const { browser, page, logs } = await open();
  const dialogOpen = () => page.evaluate(() => !!document.querySelector('[data-slot="dialog-content"][data-open]'));
  const popupInfo = (sel) => page.evaluate((sel) => {
    const els = [...document.querySelectorAll(sel)].filter((e) => e.getBoundingClientRect().width > 0);
    const el = els[els.length - 1];
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + Math.min(20, r.height / 2));
    return {
      inDialog: !!el.closest('[data-slot="dialog-content"]'),
      parentTag: el.parentElement?.tagName + '.' + (el.parentElement?.className || ''),
      rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
      hitInside: !!hit && el.contains(hit),
      role: el.getAttribute('role'),
    };
  }, sel);
  await page.getByRole('button', { name: '顧客の一覧を開く' }).click();
  await page.waitForSelector('.ssg-root [data-pane="center"].ssg-body-row');
  await page.waitForTimeout(400);

  // 1. 列メニュー
  const header = page.locator('[data-slot="dialog-content"] [role="columnheader"][data-ssg-col-key="region"]');
  await header.hover();
  await header.locator('button[aria-haspopup="menu"]').click();
  await page.waitForTimeout(300);
  rec('colmenu-open', { info: await popupInfo('[role="menu"]'), dialog: await dialogOpen() });
  const items = await page.evaluate(() => [...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((e) => e.textContent.trim()));
  rec('colmenu-items', { items });
  await page.screenshot({ path: __dirname + '/shots/05-colmenu.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  rec('colmenu-esc', { menu: await popupInfo('[role="menu"]'), dialog: await dialogOpen() });

  // 2. 列メニュー → フィルター(マウスで押す)
  await header.hover();
  await header.locator('button[aria-haspopup="menu"]').click();
  await page.waitForTimeout(300);
  const filterItem = page.locator('[role="menu"] [role^="menuitem"]').filter({ hasText: /フィルター|絞り込み/ }).first();
  const hasFilterItem = await filterItem.count();
  rec('filter-item', { count: hasFilterItem });
  if (hasFilterItem) {
    await filterItem.click();
    await page.waitForTimeout(600);
    const fp = await popupInfo('.ssg-filter-popover, [role="dialog"].ssg-popover, .ssg-popover');
    rec('filter-open', { info: fp, dialog: await dialogOpen() });
    await page.screenshot({ path: __dirname + '/shots/05-filter.png' });
    // 「関東」だけにする: チェックボックスを押す
    const labels = await page.evaluate(() => { const d = [...document.querySelectorAll('[role="dialog"]')].filter((e) => !e.matches('[data-slot]')).pop(); return d ? { cls: d.className, text: d.innerText.slice(0, 400) } : null; });
    rec('filter-labels', { labels });
    // 「関東」の行を押して選ぶ(マウス)
    const kanto = page.locator('[role="dialog"]:not([data-slot])').getByText('関東', { exact: true }).first();
    if (await kanto.count()) { await kanto.click(); await page.waitForTimeout(300); }
    rec('filter-after-click', { counts: await page.evaluate(() => window.__app.customerGrid.current.getRowCounts()), dialog: await dialogOpen() });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    rec('filter-esc', { info: await popupInfo('.ssg-popover'), dialog: await dialogOpen() });
  }

  // 3. select の一覧(地域のセルをダブルクリック)
  const cell = page.locator('[data-slot="dialog-content"] [data-pane="center"].ssg-body-row').nth(1).locator('[role="gridcell"][data-ssg-col-key="region"]');
  const cellText = await cell.textContent();
  await cell.dblclick();
  await page.waitForTimeout(400);
  const lb = await popupInfo('[role="listbox"]');
  rec('select-open', { cellText, info: lb, dialog: await dialogOpen() });
  await page.screenshot({ path: __dirname + '/shots/05-select.png' });
  // マウスで「沖縄」は無いので「四国」を押す
  const opt = page.locator('[role="listbox"] [role="option"]').filter({ hasText: '四国' }).first();
  if (await opt.count()) {
    await opt.click();
    await page.waitForTimeout(300);
  }
  rec('select-picked', { cellText: await cell.textContent(), dialog: await dialogOpen() });
  // もう一度開いて Esc
  await cell.dblclick();
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  rec('select-esc', { list: await popupInfo('[role="listbox"]'), cellText: await cell.textContent(), dialog: await dialogOpen() });

  // 4. 右クリックメニュー
  await cell.click({ button: 'right' });
  await page.waitForTimeout(300);
  rec('ctx-open', { info: await popupInfo('[role="menu"]'), dialog: await dialogOpen() });
  await page.screenshot({ path: __dirname + '/shots/05-ctx.png' });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  rec('ctx-esc', { menu: await popupInfo('[role="menu"]'), dialog: await dialogOpen() });

  // 5. 編集して Esc
  await cell.click();
  await page.keyboard.press('F2');
  await page.waitForTimeout(200);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  rec('edit-esc', { dialog: await dialogOpen() });

  // 6. Ctrl+F の検索バー
  await page.keyboard.press('Control+f');
  await page.waitForTimeout(300);
  rec('find-open', { bar: await popupInfo('.ssg-find-bar'), dialog: await dialogOpen() });
  await page.keyboard.type('関東');
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  rec('find-esc', { bar: await popupInfo('.ssg-find-bar'), dialog: await dialogOpen() });

  // 7. 範囲を選んで Esc(範囲を外す)→ もう一度 Esc(ダイアログが閉じる)
  await cell.click();
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  rec('range-esc1', { dialog: await dialogOpen() });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  rec('range-esc2', { dialog: await dialogOpen() });

  save('t05-popups.json', { results, logs: logs.filter((l) => !['debug', 'info'].includes(l.type)).map((l) => l.text.slice(0, 300)) });
  console.log(JSON.stringify(logs.filter((l) => !['debug', 'info'].includes(l.type)).map((l) => l.text.slice(0, 160)), null, 1));
  await browser.close();
})();
