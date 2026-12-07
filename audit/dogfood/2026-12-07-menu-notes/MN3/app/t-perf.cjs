const { open, rclick, menuItems, closeMenu } = require('./lib.cjs');
async function measure(page, action) {
  await page.evaluate(() => {
    window.__perf = { t0: 0 };
    const n0 = window.__mn3.rowsChanges.length;
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[role=menuitem]')) window.__perf.t0 = performance.now(); }, { capture: true, once: true });
    document.addEventListener('keydown', (e) => { if (!window.__perf.t0) window.__perf.t0 = performance.now(); }, { capture: true, once: true });
    window.__perf.done = new Promise((resolve) => {
      const tick = () => {
        if (window.__mn3.rowsChanges.length > n0) {
          const t1 = window.__mn3.lastRowsChangeAt;
          requestAnimationFrame(() => setTimeout(() => resolve({ toChange: t1 - window.__perf.t0, toPaint: performance.now() - window.__perf.t0 }), 0));
        } else setTimeout(tick, 5);
      };
      tick();
    });
  });
  await action();
  return page.evaluate(() => Promise.race([window.__perf.done, new Promise((r) => setTimeout(() => r({ timeout: true }), 60000))]));
}
const f = (x) => (x.timeout ? 'timeout' : `${x.toChange.toFixed(0)}ms / paint ${x.toPaint.toFixed(0)}ms`);
(async () => {
  const q = process.argv[2] || '';
  const { browser, page, logs } = await open('rows=200000&failRate=0' + (q ? '&' + q : ''), { settle: 2500 });
  const g = (fn, a) => page.evaluate(fn, a);
  const res = {};
  const sel = async (r0, c0, r1, c1) => { await g(([r0, c0, r1, c1]) => { const gr = window.__mn3.grid(); gr.scrollToRow(r0, { align: 'start' }); gr.selectRange({ start: { row: r0, col: c0 }, end: { row: r1, col: c1 } }); }, [r0, c0, r1, c1]); await page.waitForTimeout(400); };
  const keyAt = (i) => g((i) => window.__mn3.grid().getRowKey(i), i);
  const viaMenu = async (rk, ck, name) => { await rclick(page, rk, ck); return measure(page, () => page.getByRole('menuitem', { name, exact: true }).click()); };
  const undo = async () => { await page.keyboard.press('Control+z'); await page.waitForTimeout(1500); };
  for (let round = 1; round <= 2; round++) {
    const R = (k, v) => { (res[k] ||= []).push(f(v)); };
    await sel(100000, 3, 100000, 3);
    R('insert 1 row (menu)', await viaMenu(await keyAt(100000), 'memo', '上に行を挿入')); await undo();
    await sel(100000, 3, 100999, 3);
    R('insert 1000 rows (menu)', await viaMenu(await keyAt(100002), 'memo', '上に 1000 行を挿入')); await undo();
    await sel(100000, 3, 100000, 3);
    R('delete 1 row (menu)', await viaMenu(await keyAt(100000), 'memo', '行を削除')); await undo();
    await sel(100000, 3, 100999, 3);
    R('delete 1000 rows (menu)', await viaMenu(await keyAt(100002), 'memo', '1000 行を削除')); await undo();
    await sel(100000, 2, 100999, 4);
    R('clear 1000x3 (menu)', await viaMenu(await keyAt(100002), 'memo', '内容を消す')); await undo();
    await sel(100000, 2, 100999, 4);
    R('clear 1000x3 (Delete key)', await measure(page, () => page.keyboard.press('Delete'))); await undo();
    // 貼り付け 1000x3
    await g(() => { const r = window.__mn3.rows(); const lines = []; for (let i = 0; i < 1000; i++) lines.push(['勘定' + i, '貼った摘要 ' + i, String(i * 10)].join('\t')); return navigator.clipboard.writeText(lines.join('\n')); });
    await sel(50000, 2, 50000, 2);
    R('paste 1000x3 (menu)', await viaMenu(await keyAt(50000), 'account', '貼り付け')); await undo();
    await sel(50000, 2, 50000, 2);
    R('paste 1000x3 (Ctrl+V)', await measure(page, () => page.keyboard.press('Control+v'))); await undo();
    // 切り取り(メニュー)→ 貼り付け(Ctrl+V)
    await sel(60000, 3, 60999, 3);
    await rclick(page, await keyAt(60002), 'memo');
    await page.getByRole('menuitem', { name: '切り取り', exact: true }).click();
    await page.waitForTimeout(500);
    await sel(70000, 3, 70000, 3);
    R('cut(menu) 1000 → Ctrl+V', await measure(page, () => page.keyboard.press('Control+v'))); await undo();
  }
  // 列ぜんぶ(20 万行)の内容を消す・全行の削除(1 回)
  {
    const hb = await g(() => { const h = [...document.querySelectorAll('[role=columnheader]')].find((e) => e.textContent.includes('担当')); return h.getBoundingClientRect().toJSON(); });
    await page.mouse.click(hb.x + 20, hb.y + hb.height / 2);
    await page.waitForTimeout(300);
    const rk = await g(() => { const gr = window.__mn3.grid(); const r = gr.getVisibleRowRange(); return gr.getRowKey(r.startIndex + 2); });
    const r1 = await viaMenu(rk, 'person', '内容を消す');
    res['clear whole column 200k (menu)'] = [f(r1)];
    await undo();
    await page.mouse.click(hb.x + 20, hb.y + hb.height / 2);
    await page.waitForTimeout(300);
    const r2 = await measure(page, () => page.keyboard.press('Delete'));
    res['clear whole column 200k (Delete key)'] = [f(r2)];
    await undo();
    // 全部の行を選んで削除
    await sel(0, 0, 199999, 6);
    await rclick(page, await keyAt(2), 'memo');
    const m = await menuItems(page);
    const delItem = m.items.find((t) => t.includes('行を削除'));
    res['menu for all rows'] = [JSON.stringify(m.items.slice(4, 8))];
    const r3 = await measure(page, () => page.getByRole('menuitem', { name: delItem.replace(' {danger}', ''), exact: true }).click());
    res['delete all 200k rows (menu)'] = [f(r3)];
    res['rows after'] = [String(await g(() => window.__mn3.rows().length))];
    const t0 = Date.now();
    await page.keyboard.press('Control+z');
    await page.waitForFunction(() => window.__mn3.rows().length === 200000, null, { timeout: 60000 });
    res['undo delete all'] = [`${Date.now() - t0}ms(node 側)`];
  }
  console.log(JSON.stringify(res, null, 1));
  console.log(logs.filter((l) => !/DevTools/.test(l)).slice(0, 20).join('\n'));
  await browser.close();
})();
