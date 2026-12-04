// 共同編集: 人の枠が動いている間にセルを編集する・飾りの更新で行が描き直されないか
const { open, shot } = require('./lib.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&rows=${mode}`);
  await page.waitForTimeout(2500);
  // 1) 行・セルの描き直しを数える
  const muts = await page.evaluate(async () => {
    const a = window.__app;
    const rows = [...document.querySelectorAll('.ssg-body-row')];
    let n = 0; const kinds = {};
    const mo = new MutationObserver((recs) => { for (const r of recs) { n++; const k = r.type + ':' + (r.attributeName || '') + ':' + (r.target.className || r.target.nodeName); kinds[k] = (kinds[k] || 0) + 1; } });
    for (const r of rows) mo.observe(r, { subtree: true, attributes: true, childList: true, characterData: true });
    const keys = a.rawRows().map((r) => r.id);
    for (let i = 0; i < 20; i++) {
      a.setPeople((l) => l.map((p, j) => ({ ...p, rowKey: keys[(i + j * 5) % 20], columnKey: ['slot', 'staff', 'store', 'role', 'memo'][(i + j) % 5] })));
      a.flush();
      await new Promise((r) => requestAnimationFrame(() => r()));
    }
    // 中身が同じ配列を作り直す
    for (let i = 0; i < 10; i++) { a.setPeople((l) => l.map((p) => ({ ...p }))); a.flush(); await new Promise((r) => requestAnimationFrame(() => r())); }
    await new Promise((r) => setTimeout(r, 100));
    mo.disconnect();
    return { n, kinds };
  });
  console.log('row mutations while moving decorations x20 (+10 same):', JSON.stringify(muts));
  // 2) 人が動いている間に編集
  await page.evaluate(() => window.__app.setPresencePaused(false));
  const cell = page.locator('.ssg-body-row[data-row-key="S-00005"] [data-ssg-col-key="memo"]');
  await cell.dblclick();
  const text = 'ゆっくり打つ';
  for (const ch of 'slow typing during presence') { await page.keyboard.type(ch); await page.waitForTimeout(180); }
  const state = await page.evaluate(() => ({ active: document.activeElement?.className, val: document.activeElement?.value }));
  console.log('editor while presence moving:', state);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  console.log('committed', await page.evaluate(() => window.__app.rawRows().find((r) => r.id === 'S-00005').memo));
  // 3) 人の枠が編集中のセルに来る
  await page.evaluate(() => window.__app.setPresencePaused(true));
  await page.locator('.ssg-body-row[data-row-key="S-00006"] [data-ssg-col-key="staff"]').dblclick();
  await page.keyboard.type('abc');
  await page.evaluate(() => { window.__app.setPeople((l) => l.map((p, i) => (i === 1 ? { ...p, rowKey: 'S-00006', columnKey: 'staff' } : p))); window.__app.flush(); });
  await page.waitForTimeout(400);
  console.log('editor after deco moved onto it:', await page.evaluate(() => ({ active: document.activeElement?.className, val: document.activeElement?.value })));
  await shot(page, `live-${mode}-editing-under-person`);
  await page.keyboard.press('Escape');
  console.log(logs.filter((l) => !l.includes('[vite]') && !/agent repair|what it means|deeper evidence|in <App>|at http|HUGE_FAN_IN/.test(l)).join('\n').slice(0, 2500));
  await browser.close();
})();
