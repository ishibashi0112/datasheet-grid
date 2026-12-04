// 削除の行の場所: 並べ替えなし / 降順 / 絞り込み(全体の検索)
const { open, barText } = require('./common');
const collect = require('./collect');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await fetch(require('./common').BASE + '/api/inventory', { method: 'DELETE' });
  const { browser, page, logs } = await open('/');
  const ctx = await page.evaluate(() => ({ rows: window.__rd2.rows(), base: window.__rd2.baseline() }));
  const curKeys = new Set(ctx.rows.map((r) => r.sku));
  const removed = ctx.base.filter((r) => !curKeys.has(r.sku));
  // 1) 並べ替えなし: baseline の並びで、すぐ前にあった今もある行の次
  let list = await collect(page);
  console.log('total rows in view order:', list.length, 'removed:', list.filter((r) => r.removed).length, 'indices contiguous:', list.every((r, i) => r.idx === i));
  let bad = [];
  for (const rm of removed) {
    const bi = ctx.base.findIndex((r) => r.sku === rm.sku);
    let prev = null;
    for (let j = bi - 1; j >= 0; j--) if (curKeys.has(ctx.base[j].sku)) { prev = ctx.base[j].sku; break; }
    const pos = list.findIndex((r) => r.key === rm.sku && r.removed);
    const prevPos = prev ? list.findIndex((r) => r.key === prev && !r.removed) : -1;
    // 前の行の次(間に削除の行や追加の行が入るのは許す)
    const between = list.slice(prevPos + 1, pos);
    if (pos < 0 || pos < prevPos || between.some((r) => !r.removed && !r.added)) bad.push({ sku: rm.sku, prev, pos, prevPos, between: between.map((r) => r.key) });
  }
  console.log('unsorted placement bad:', JSON.stringify(bad));
  // 2) 降順
  await page.evaluate(() => window.__rd2.grid().applyState({ sort: [{ columnKey: 'qty', direction: 'desc' }] }));
  await sleep(800);
  console.log('state sort:', JSON.stringify(await page.evaluate(() => window.__rd2.grid().getState().sort)));
  list = await collect(page);
  const qtyOf = (r) => (r.removed ? ctx.base : ctx.rows).find((x) => x.sku === r.key)?.qty ?? null;
  const seq = list.map((r) => ({ k: r.key, rm: r.removed, q: qtyOf(r) }));
  const viol = [];
  for (let i = 1; i < seq.length; i++) { const a = seq[i - 1].q ?? -1, b = seq[i].q ?? -1; if (b > a) viol.push(`${seq[i - 1].k}${seq[i - 1].rm ? '(rm)' : ''}:${a} > ${seq[i].k}${seq[i].rm ? '(rm)' : ''}:${b}`); }
  console.log('desc rows', seq.length, 'removed in list', seq.filter((s) => s.rm).length, 'order violations', viol.length, viol.slice(0, 5).join(' ; '));
  console.log('removed positions (desc):', seq.map((s, i) => (s.rm ? `${i}:${s.k}:${s.q}` : null)).filter(Boolean).join(' '));
  // 3) 絞り込み
  await page.evaluate(() => window.__rd2.grid().applyState({ sort: [] }));
  await page.fill('input[placeholder="Filter all columns"]', 'Nagoya');
  await sleep(900);
  list = await collect(page, { cols: ['warehouse'] });
  const rmIn = list.filter((r) => r.removed).map((r) => r.key);
  const expected = removed.filter((r) => r.warehouse === 'Nagoya').map((r) => r.sku);
  const nonNagoya = list.filter((r) => r.vals.warehouse !== 'Nagoya').map((r) => r.key + ':' + r.vals.warehouse);
  console.log('filter Nagoya: rows', list.length, 'removed', JSON.stringify(rmIn), 'expected', JSON.stringify(expected), 'non-Nagoya rows', nonNagoya.slice(0, 5).join(','));
  console.log('bar:', await barText(page));
  console.log(logs.join('\n'));
  await browser.close();
})();
