// 普段の流れ: 何行も直す → 保存(ランダムに失敗・一部失敗)→ 待つ間も直す → 再保存。最後にクライアントとサーバーを突き合わせる
const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
let seed = Number(process.env.SEED || 7);
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  await page.evaluate(() => window.__server.setServerMode('random'));
  const keys = (await L.visibleRowKeys(page)).slice(0, 12);
  const cols = ['price', 'stock', 'memo', 'active'];
  let saves = 0;
  const intended = new Map(); // ユーザーが最後に入れた値
  const rowVal = (id, k) => page.evaluate(([id, k]) => window.__app.getRows().find((r) => r.id === id)[k], [id, k]);
  for (let step = 0; step < 40; step++) {
    const k = keys[Math.floor(rnd() * keys.length)];
    const c = cols[Math.floor(rnd() * cols.length)];
    if (c === 'active') { const v = await rowVal(k, c); await L.clickCellEdge(page, k, c); await page.keyboard.press('Space'); await page.waitForTimeout(60); intended.set(k + '|' + c, !v); }
    else if (c === 'memo') { await L.typeInto(page, k, c, 'm' + step); intended.set(k + '|' + c, 'm' + step); }
    else { const v = Math.floor(rnd() * 1000); await L.typeInto(page, k, c, String(v)); intended.set(k + '|' + c, v); }
    if (step % 6 === 5) {
      const btn = page.locator('[data-testid=save]');
      if (await btn.isEnabled()) { await btn.click(); saves++; }
    }
  }
  // 残りを保存しきる(最大 10 回)
  for (let i = 0; i < 10; i++) {
    await page.waitForFunction(() => !document.querySelector('[data-testid=save][data-loading]'), null, { timeout: 10000 });
    const ch = await L.changes(page);
    if (ch.rowCount === 0) break;
    await page.evaluate(() => window.__server.setServerMode('ok'));
    await page.locator('[data-testid=save]').click(); saves++;
    await page.waitForTimeout(300);
  }
  await page.waitForFunction(() => !document.querySelector('[data-testid=save][data-loading]'), null, { timeout: 10000 });
  await page.waitForTimeout(300);
  const lost = [];
  for (const [kc, v] of intended) { const [id, c] = kc.split('|'); const sv = await page.evaluate(([id, c]) => window.__server.getServerRow(id)[c], [id, c]); if (!Object.is(sv, v)) lost.push(`${kc}: intended=${JSON.stringify(v)} server=${JSON.stringify(sv)} client=${JSON.stringify(await rowVal(id, c))}`); }
  const result = await page.evaluate(() => {
    const ch = window.__grid.current.getChanges();
    const unsaved = new Map(ch.rows.map((r) => [String(r.rowKey), new Set(r.columnKeys)]));
    const diverged = [];
    for (const row of window.__app.getRows()) {
      const s = window.__server.getServerRow(row.id);
      for (const k of ['name', 'category', 'supplierId', 'supplierCode', 'currency', 'price', 'stock', 'active', 'memo']) {
        if (!Object.is(row[k], s[k]) && !unsaved.get(row.id)?.has(k)) diverged.push(`${row.id}.${k}: client=${JSON.stringify(row[k])} server=${JSON.stringify(s[k])}`);
      }
    }
    return { unsaved: ch.rowCount, diverged, requests: window.__server.requestLog.length };
  });
  log(`Q=${process.env.Q || ''} seed=${process.env.SEED || 7} saves=${saves} requests=${result.requests} unsavedLeft=${result.unsaved} silentDivergence=${result.diverged.length}`);
  for (const d of result.diverged.slice(0, 8)) log('   ', d);
  log(`   lostEdits=${lost.length}/${intended.size}`);
  for (const d of lost.slice(0, 6)) log('     lost', d);
  await browser.close();
  const errs = logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools'));
  if (errs.length) console.log(errs.join('\n'));
})();
