const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '?rateAgg=1' });
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  const rates = await g(() => ['corp', 'sales', 'sales-d1', 'sales-d1-s1', 'sales-d2-s3'].map((k) => [k, document.querySelector(`.ssg-body-row[data-pane="center"][data-row-key="${k}"] [data-ssg-col-key="rate"]`)?.textContent]));
  const tot = await g(() => document.querySelector('.ssg-total-row [data-ssg-col-key="rate"]')?.textContent);
  const st = await L.appState(page);
  const ids = new Set(st.rows.map((r) => r.parentId));
  const sub = (pid) => { const out = []; const walk = (id) => { for (const r of st.rows.filter((x) => x.parentId === id)) { if (ids.has(r.id)) walk(r.id); else out.push(r); } }; walk(pid); return out; };
  const rate = (list) => { const a = list.reduce((s, r) => s + (r.actual ?? 0), 0); const b = list.reduce((s, r) => s + (r.budget ?? 0), 0); return ((a / b) * 100).toFixed(1) + '%'; };
  console.log('消化率(集計関数)', JSON.stringify(rates), '合計行', tot);
  console.log('期待 corp', rate(sub('corp')), 'sales-d1-s1', rate(sub('sales-d1-s1')));
  await L.shot(page, '25-rate-agg.png');
  console.log(logs.join('\n'));
  await browser.close();
})();
