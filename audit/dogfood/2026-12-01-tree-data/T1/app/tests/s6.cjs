const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  const toggle = async (k) => { await page.locator(`.ssg-body-row[data-pane="center"][data-row-key="${k}"] .ssg-tree-toggle`).click(); await page.waitForTimeout(400); };
  const bar = () => g(() => [...document.querySelectorAll('.ssg-bar--top, .ssg-bar--bottom')].map((e) => e.innerText.replace(/\s+/g, ' ')).join(' || '));
  const total = () => g(() => ['headcount', 'budget', 'actual'].map((k) => document.querySelector(`.ssg-total-row [data-ssg-col-key="${k}"]`)?.textContent));
  const before = (await L.appState(page)).state.closedTreeRows.slice().sort();
  // 絞り込む前に営業本部を閉じておく
  await toggle('sales-d2');
  const preFilterClosed = (await L.appState(page)).state.closedTreeRows.slice().sort();
  // G1. 全体フィルター「企画」
  const gf = page.getByPlaceholder('グローバルフィルター');
  await gf.click();
  await page.keyboard.type('Kikaku'.length ? '' : '');
  await gf.fill('企画');
  await page.waitForTimeout(800);
  const m1 = (r) => ['name', 'manager', 'status', 'memo'].some((k) => String(r[k] ?? '').includes('企画')) || ['headcount', 'budget', 'actual'].some((k) => String(r[k] ?? '').includes('企画'));
  let res = await L.check(page, 'G1 全体フィルター「企画」', { match: m1, filtering: true, closed: [] });
  console.log('G1 bar', await bar());
  console.log('G1 合計行', await total());
  console.log('G1 state.closedTreeRows', (await L.appState(page)).state.closedTreeRows.length);
  // 当たった行の期待の合計
  const leafSum = (rows, match) => { const isParent = new Set(rows.map((r) => r.parentId)); return rows.filter((r) => match(r) && !isParent.has(r.id)).reduce((a, r) => a + (r.budget ?? 0), 0); };
  console.log('G1 当たった末端の予算の合計', L.yen(leafSum(res.rows, m1)), '当たった行', res.exp.matched.size);
  const sample = res.dom.filter((d) => d.key.endsWith('-s4') || d.key === 'sales-d5' || d.key === 'sales').slice(0, 6).map((d) => [d.key, d.name, d.headcount, d.budget, d.expanded, d.toggle, d.cls]);
  console.log('G1 例', JSON.stringify(sample));
  await L.shot(page, '12-filter-kikaku.png');
  // 絞り込み中に閉じる(営業本部)
  await toggle('sales');
  const during = (await L.appState(page)).state.closedTreeRows.slice().sort();
  console.log('G1 絞り込み中に閉じた後の state の閉じた数', during.length, '絞り込む前', preFilterClosed.length, '同じ?', JSON.stringify(during) === JSON.stringify(preFilterClosed));
  // G2. 外す
  await gf.fill('');
  await page.waitForTimeout(800);
  const after = (await L.appState(page)).state.closedTreeRows.slice().sort();
  console.log('G2 外した後 戻った?', JSON.stringify(after) === JSON.stringify(preFilterClosed));
  await L.check(page, 'G2 外した後');
  // G3. 列フィルター 人数 >= 12 (applyState で)
  await g(() => window.__app.grid().applyState({ filters: { columnFilters: { headcount: { kind: 'number', raw: '>=12', parsed: { mode: 'comparison', operator: '>=', value: 12 } } } } }));
  await page.waitForTimeout(800);
  console.log('G3 state.filters', JSON.stringify((await L.appState(page)).state.filters));
  const m3 = (r) => typeof r.headcount === 'number' && r.headcount >= 12;
  res = await L.check(page, 'G3 人数 >= 12', { match: m3, filtering: true, closed: [] });
  console.log('G3 bar', await bar());
  console.log('G3 合計行', await total(), '期待の予算', L.yen(leafSum(res.rows, m3)));
  await L.shot(page, '13-filter-headcount.png');
  console.log(logs.join('\n'));
  await browser.close();
})();
