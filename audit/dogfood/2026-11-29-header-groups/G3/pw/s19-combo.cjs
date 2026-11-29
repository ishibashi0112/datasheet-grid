const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ init: () => localStorage.clear(), viewport: { width: 1500, height: 700 } });
  const lastQuery = () => page.evaluate(() => { const g = window.__server.serverLog.filter((e) => e.kind === 'getRows'); return JSON.stringify(g[g.length - 1].detail.query); });
  const cell = (rowKey, colKey) => page.evaluate(([r, c]) => {
    const el = document.querySelector(`[role="row"][data-row-key="${r}"] [role="gridcell"][data-ssg-col-key="${c}"]`);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2, text: el.textContent.trim() };
  }, [rowKey, colKey]);
  // (1) 状態の列フィルター(画面から): 保留を外す
  await L.openColumnMenu(page, 'status');
  await page.click('[role="menu"] [role^="menuitem"]:has-text("フィルター…")');
  await page.waitForTimeout(800);
  await page.click('label:has-text("保留")');
  await page.waitForTimeout(200);
  await page.click('button:has-text("閉じる")');
  await page.waitForTimeout(1500);
  console.log('状態の保留を外す query:', await lastQuery());
  // (2) 配送を閉じる(状態は残る)→ 住所でフィルター(閉じて隠れた列)
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', false));
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: { ...window.__grid.getState().filters.columnFilters, address: { kind: 'text', value: '東京' } } } }));
  await page.waitForTimeout(1500);
  console.log('閉じた配送の住所にフィルター query:', await lastQuery());
  const top = await page.evaluate(() => document.querySelector('.ssg-root')?.innerText.split('\n').slice(0, 6).join(' | '));
  console.log('上のバー:', top);
  await L.shot(page, '19-filter-hidden');
  await page.evaluate(() => window.__grid.applyState({ filters: { columnFilters: {} } }));
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', true));
  await page.waitForTimeout(1500);
  // (3) 保存中に閉じる → 失敗 → ロールバック → 開く
  await page.selectOption('[data-testid="fail-mode"]', 'always');
  let c = await cell(2, 'address');
  const orig = c.text;
  await page.mouse.click(c.x, c.y);
  await page.keyboard.type('大阪');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(80);
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', false));
  await page.waitForTimeout(1500);
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', true));
  await page.waitForTimeout(300);
  c = await cell(2, 'address');
  console.log('保存中に閉じて失敗 → 開く: 元', orig, '今', c.text, JSON.stringify(await page.evaluate(() => window.__events.splice(-2))));
  await L.shot(page, '19-rollback-hidden');
  // (4) keep の取り直し中に列をドラッグ
  await page.selectOption('[data-testid="fail-mode"]', 'never');
  await page.selectOption('[data-testid="refetch"]', 'keep');
  await page.evaluate(() => window.__server.setReadDelay(2500));
  await page.click('[data-testid="refresh"]');
  await page.waitForTimeout(300);
  const g = await L.groupGripOf(page, 'money');
  const cust = await L.groupBox(page, 'customer');
  await L.dragFrom(page, g, { x: cust.x + 10, y: g.y + 60 }, { beforeUp: async () => { await L.shot(page, '19-drag-during-keep'); } });
  console.log('keep の取り直し中に金額グループを顧客の前へ:', await L.order(page), 'refetching=', await page.evaluate(() => document.querySelector('.ssg-root').classList.contains('ssg-root--refetching')));
  await page.waitForTimeout(2800);
  await L.shot(page, '19-after-keep');
  // (5) 取り直し中に開閉
  await page.click('[data-testid="refresh"]');
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__grid.setColumnGroupOpen('shipping', false));
  await page.waitForTimeout(200);
  await L.shot(page, '19-close-during-keep');
  await page.waitForTimeout(2800);
  await L.shot(page, '19-close-during-keep-after');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
