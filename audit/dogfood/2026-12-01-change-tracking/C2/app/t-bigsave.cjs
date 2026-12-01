const { open, checkMarks, cell } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await open(BASE + `?auto=0&fail=0&group=1&mode=applyRows&overlay=1&latency=1500,1500`);
  const ev = (fn, a) => page.evaluate(fn, a);
  await page.getByRole('button', { name: '10,000 行を直す' }).click();
  await page.waitForTimeout(500);
  out('status', await page.getByTestId('status').innerText());
  await ev(() => { const s = window.__c2.server; s.patchPerTick = 500; s.otherCountRate = 0.5; });
  const t0 = Date.now();
  await page.getByRole('button', { name: /保存\(/ }).click();
  // 待つ間に外の更新を 3 回
  for (let i = 0; i < 3; i++) { await page.waitForTimeout(300); await ev(() => window.__c2.server.tick()); }
  await page.waitForSelector('button.primary:not(:disabled), .modal', { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(500);
  out('elapsed', Date.now() - t0, 'status', await page.getByTestId('status').innerText());
  const modal = await page.locator('.modal').count();
  out('conflict modal', modal, modal ? await page.locator('.modal h2').innerText() : '');
  out(JSON.stringify(await checkMarks(page, 'bigsave')));
  // サーバーと画面の値の食い違い(未保存でないのにサーバーと違うセル)
  const stale = await ev(() => { const g = window.__c2.grid(); const unsaved = new Map(g.getChanges().rows.map((r) => [r.rowKey, new Set(r.columnKeys)])); let n = 0; const ex = []; for (const r of window.__rows) { const srv = window.__c2.server.rows.get(r.id); if (!srv) continue; for (const c of ['countQty', 'counter', 'bookQty']) { if (!Object.is(r[c], srv[c]) && !unsaved.get(r.id)?.has(c)) { n++; if (ex.length < 3) ex.push(`${r.id}/${c} 画面=${r[c]} サーバー=${srv[c]}`); } } } return { n, ex }; });
  out('印が無いのにサーバーと違うセル', JSON.stringify(stale));
  if (logs.length) out('logs', logs.join('\n'));
  await browser.close();
})();
