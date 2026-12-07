// 「値」で絞り込む: 列の種類ごとの条件と件数を自分で数えた期待値と比べる
const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.setup('');
  const out = (k, v) => console.log(k, JSON.stringify(v));
  const cases = [['H-000005', 'staff'], ['H-000013', 'count'], ['H-000005', 'date'], ['H-000005', 'store'], ['H-000004', 'remarks'], ['H-000005', 'content'], ['H-000005', 'sales'], ['H-000005', 'due']];
  for (const [rk, ck] of cases) {
    await page.evaluate(() => window.__mn5.grid.applyState({ filters: { globalText: '', columnFilters: {} } }));
    await page.evaluate(() => window.__mn5.grid.scrollToTop());
    await page.waitForTimeout(300);
    const ci = await page.evaluate((ck) => window.__mn5.grid.getColIndex(ck), ck);
    await page.evaluate((ci) => window.__mn5.grid.scrollToCell(0, ci), ci);
    await page.waitForTimeout(300);
    await L.rightClickCell(page, rk, ck);
    const label = (await L.menuItems(page)).find((i) => i.includes('絞り込む'));
    await L.chooseMenu(page, '絞り込む');
    await page.waitForTimeout(400);
    const st = await L.state(page);
    const r = await page.evaluate(([rk, ck]) => {
      const rows = window.__mn5.getRows();
      const v = rows.find((r) => r.id === rk)[ck];
      const expected = rows.filter((r) => (v === '' || v == null ? r[ck] === '' || r[ck] == null : r[ck] === v)).length;
      return { value: v, expected, shown: window.__mn5.grid.getRowCounts().shown };
    }, [rk, ck]);
    out(`${ck}`, { label, filter: st.filters.columnFilters[ck], ...r, ok: r.expected === r.shown });
  }
  console.log('LOGS', logs.filter((l) => /^\[(warning|error)\]|pageerror/.test(l)).map((l) => l.slice(0, 160)).join('\n'));
  await browser.close();
})();
