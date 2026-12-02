const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  const sortBy = async (colKey, label) => {
    const h = page.locator(`.ssg-header-row [data-ssg-col-key="${colKey}"]`).first();
    const b = await h.boundingBox();
    await page.mouse.click(b.x + 20, b.y + b.height / 2, { button: 'right' });
    await page.waitForTimeout(400);
    const items = await g(() => [...document.querySelectorAll('[role="menuitem"], [role="menuitemradio"]')].map((e) => e.textContent.trim()));
    const it = page.locator('[role="menuitem"], [role="menuitemradio"]').filter({ hasText: label }).first();
    await it.click();
    await page.waitForTimeout(700);
    return items;
  };
  const leafAgg = (rows) => {
    const byParent = new Map();
    for (const r of rows) { if (!byParent.has(r.parentId)) byParent.set(r.parentId, []); byParent.get(r.parentId).push(r); }
    const memo = new Map();
    const f = (r, k) => { const ks = byParent.get(r.id) || []; if (!ks.length) return r[k] ?? null; let s = 0; let any = false; for (const c of ks) { const v = f(c, k); if (v != null) { s += v; any = true; } } return any ? s : null; };
    return f;
  };
  const items = await sortBy('headcount', '降順');
  console.log('列メニュー', items);
  let st = await L.appState(page);
  console.log('sort', JSON.stringify(st.state.sort));
  const f = leafAgg(st.rows);
  const desc = (k) => (a, b) => (f(b, k) ?? -Infinity) - (f(a, k) ?? -Infinity);
  await L.check(page, 'H1 人数の降順', { sort: desc('headcount') });
  await L.shot(page, '14-sort-headcount.png');
  // 開いて中を見る
  await g(() => window.__app.grid().expandAllTreeRows());
  await page.waitForTimeout(600);
  await L.check(page, 'H1 全部開いた', { sort: desc('headcount'), closed: [] });
  // スクロールして下の方も
  for (const y of [3000, 20000, 40000, 69000]) {
    await g((y) => window.__app.grid().setScrollPosition({ top: y }), y);
    await page.waitForTimeout(400);
    await L.check(page, `H1 スクロール ${y}`, { sort: desc('headcount'), closed: [] });
  }
  await g(() => window.__app.grid().collapseAllTreeRows());
  await page.waitForTimeout(400);
  await L.check(page, 'H1 全部閉じた', { sort: desc('headcount') });
  await g(() => window.__app.grid().expandAllTreeRows());
  await g(() => window.__app.grid().scrollToTop());
  await page.waitForTimeout(400);
  await sortBy('budget', '昇順');
  st = await L.appState(page);
  console.log('sort', JSON.stringify(st.state.sort));
  const asc = (k) => (a, b) => (f(a, k) ?? Infinity) - (f(b, k) ?? Infinity);
  await L.check(page, 'H2 予算の昇順', { sort: asc('budget'), closed: [] });
  // 名前で
  await sortBy('name', '昇順');
  st = await L.appState(page);
  console.log('sort', JSON.stringify(st.state.sort));
  const dom = await L.domRows(page);
  console.log('H3 名前の昇順 先頭', dom.slice(0, 14).map((d) => `${'  '.repeat(Number(d.treeLevel))}${d.name}`).join('\n'));
  await L.shot(page, '15-sort-name.png');
  // 並べ替え中に末端を直して、きょうだいの中で動くか
  console.log(logs.join('\n'));
  await browser.close();
})();
