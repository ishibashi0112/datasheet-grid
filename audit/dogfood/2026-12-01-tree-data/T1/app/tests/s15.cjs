const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  const g = (fn, ...a) => page.evaluate(fn, ...a);
  const r = await g(async () => {
    const gr = window.__app.grid();
    const rows = window.__app.rows();
    const base = rows.find((r) => r.id === 'sales-d1-s1-t1');
    const next = [...rows,
      { ...base, id: 'sales-d1-s7', parentId: 'sales-d1', name: '新設課', headcount: null, budget: null, actual: null },
      { ...base, id: 'sales-d1-s7-t1', parentId: 'sales-d1-s7', name: '新設Aチーム', headcount: 4, budget: 1000000, actual: 0 },
      { ...base, id: 'sales-d1-s1-t99', parentId: 'sales-d1-s1', name: '追加チーム', headcount: 2, budget: 500000, actual: 0 },
    ];
    gr.applyRows(next);
    await new Promise((r) => setTimeout(r, 400));
    const st = gr.getState();
    return { newSectionClosed: st.closedTreeRows.includes('sales-d1-s7'), s1Closed: st.closedTreeRows.includes('sales-d1-s1'), viewNewTeam: gr.getViewRowIndex('sales-d1-s7-t1'), viewAdded: gr.getViewRowIndex('sales-d1-s1-t99'), changes: gr.getChanges().cellCount };
  });
  console.log('行を足した後', JSON.stringify(r));
  await L.check(page, '行を足した後');
  const s1 = await g(() => document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="sales-d1-s1"] [data-ssg-col-key="headcount"]').textContent);
  console.log('第一課の人数(+2 されたか)', s1);
  // 子を全部消して親を末端にする: sales-d1-s7-t1 を消す
  const r2 = await g(async () => {
    const gr = window.__app.grid();
    gr.applyRows(window.__app.rows().filter((r) => r.id !== 'sales-d1-s7-t1'));
    await new Promise((r) => setTimeout(r, 400));
    const el = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="sales-d1-s7"]');
    return { expanded: el?.getAttribute('aria-expanded'), toggle: !!el?.querySelector('.ssg-tree-toggle'), budgetRO: el?.querySelector('[data-ssg-col-key="budget"]').getAttribute('aria-readonly'), closed: gr.getState().closedTreeRows.includes('sales-d1-s7') };
  });
  console.log('子を消して末端になった課', JSON.stringify(r2));
  console.log(logs.join('\n'));
  await browser.close();
})();
