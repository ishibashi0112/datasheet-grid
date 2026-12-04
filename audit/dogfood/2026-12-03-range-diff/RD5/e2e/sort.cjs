// 並べ替え・列フィルター × 削除の行・範囲の飾り、外から rows と baseline を丸ごと差し替え
const fs = require('fs');
const { open, shot } = require('./lib.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const { browser, page, logs } = await open(`http://localhost:5675/?presence=off&rows=${mode}`);
  await page.evaluate(fs.readFileSync(__dirname + '/check.js', 'utf8'));
  await page.evaluate(fs.readFileSync(__dirname + '/mydiff.js', 'utf8'));
  const chk = async (l) => { await page.waitForTimeout(500); const r = await page.evaluate(() => { const c = window.__check(window.__app.decorations()); return { issues: c.issues.slice(0, 5), removed: c.removedSeen, decos: c.decoResults.filter((x) => Object.keys(x.panes).length).map((x) => x.id + ':' + Object.values(x.panes).map((v) => v.diff ?? 'only').join(',')).join(' '), mine: window.__mydiff().problems }; }); console.log(l, JSON.stringify(r)); };
  // 担当の列見出しのメニュー
  const hdr = page.locator('[role=columnheader]', { hasText: '担当' });
  await hdr.hover();
  const btns = await hdr.evaluate((h) => [...h.querySelectorAll('button')].map((b) => (b.getAttribute('aria-label') || b.className)));
  console.log('header buttons', btns);
  await hdr.locator('button').last().click();
  await page.waitForTimeout(300);
  const items = await page.evaluate(() => [...document.querySelectorAll('[role=menuitem], [role=menuitemradio]')].map((e) => e.textContent.trim()));
  console.log('column menu', items);
  await page.locator('[role=menuitem], [role=menuitemradio]', { hasText: '昇順' }).first().click();
  await page.waitForTimeout(600);
  // 範囲の飾り: 散らばった行(並べ替えで離れる)
  await page.evaluate(() => { const a = window.__app; a.setExtra([{ id: 'scatter', rowKeys: ['S-00009', 'S-00010', 'S-00011'], columnKeys: ['staff', 'store'], label: '確認中2', color: '#0891b2' }]); a.flush(); });
  await chk('sorted by staff asc (top)');
  await shot(page, `sort-${mode}-top`);
  // 削除の行がどこに出るか: baseline の担当の値で並ぶ
  const placement = await page.evaluate(() => { const app = window.__app; const k = 'S-00282'; const staff = app.baseline().find((r) => r.id === k).staff; return { staff }; });
  console.log('removed S-00282 staff', placement);
  // ▼ で削除の行まで回す
  for (let i = 0; i < 80; i++) { await page.click('[data-test=next]'); await page.waitForTimeout(40); const t = await page.evaluate(() => document.querySelector('.ssg-body-row--change-target')?.getAttribute('data-row-key')); if (t) { console.log('reached removed', t, i); const around = await page.evaluate((t) => { const left = [...document.querySelectorAll('.ssg-body-row[data-pane=center]')].sort((a, b) => +a.dataset.rowIndex - +b.dataset.rowIndex); const i = left.findIndex((r) => r.dataset.rowKey === t); return left.slice(Math.max(0, i - 2), i + 3).map((r) => r.dataset.rowKey + ':' + r.querySelector('[data-ssg-col-key=staff] .ssg-cell-value').textContent); }, t); console.log('around', around); break; } }
  await chk('sorted at removed');
  await shot(page, `sort-${mode}-removed`);
  // 散らばった飾りの位置
  for (const k of ['S-00009', 'S-00010', 'S-00011']) { const idx = await page.evaluate((k) => window.__app.grid.getViewRowIndex(k), k); await page.evaluate((i) => window.__app.grid.scrollToRow(i, { align: 'center' }), idx); await chk(`scatter at ${k} (view ${idx})`); }
  // 並べ替えを外して、外から rows と baseline を丸ごと差し替える(ほかの人が公開した後に取り直した)
  await page.evaluate(() => window.__app.grid.applyState({ sort: [] }));
  await page.waitForTimeout(300);
  const t0 = Date.now();
  await page.evaluate(() => {
    const a = window.__app;
    const nb = JSON.parse(JSON.stringify(a.rawRows()));
    const nr = JSON.parse(JSON.stringify(nb));
    nr[5].memo = '取り直し後の変更'; nr.splice(30, 1); nr.splice(40, 0, { ...nr[41], id: 'Z-1', memo: '新規' });
    a.setBaseline(nb); a.setRows(nr); a.flush();
  });
  const comparing = await page.evaluate(() => document.querySelector('.ssg-bar')?.textContent?.includes('比べています'));
  await chk(`after external replace (comparing shown=${comparing}, ${Date.now() - t0}ms)`);
  console.log('bar', await page.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.textContent));
  console.log('undo available after external replace?', await page.evaluate(() => window.__app.grid.canUndo()));
  await shot(page, `sort-${mode}-replaced`);
  console.log(logs.filter((l) => !l.includes('[vite]') && !/agent repair|what it means|deeper evidence|in <App>|at http|HUGE_FAN_IN/.test(l)).join('\n').slice(0, 2500));
  await browser.close();
})();
