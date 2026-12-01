const { open, checkMarks, cell } = require('./lib.cjs');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await open(BASE + '?auto=0&fail=0&latency=200,200&group=0&mode=applyRows&overlay=1');
  const ev = (fn, a) => page.evaluate(fn, a);
  const ch = () => ev(() => window.__c2.grid().getChanges().rows.map(r => `${r.rowKey}:${r.columnKeys.map(c => c + '=' + r.row[c]).join('+')}`).join(' '));
  const edit = async (id, col, text) => { const c = await cell(page, id, col); await c.click(); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(120); };
  await edit('TK1-P010000', 'countQty', '5');
  // 未保存の行の、未保存でないセルを右クリック
  await (await cell(page, 'TK1-P010000', 'name')).click({ button: 'right' });
  await page.waitForTimeout(250);
  out('menu on clean cell of dirty row', await ev(() => [...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map(e => e.textContent)));
  await page.keyboard.press('Escape');
  // (b) エディタを開いたまま revertChanges
  const c = await cell(page, 'TK1-P010000', 'countQty');
  await c.click(); await page.keyboard.type('77');
  await ev(() => window.__c2.grid().revertChanges());
  await page.waitForTimeout(200);
  out('revert while editing: editor open?', await ev(() => document.activeElement?.tagName + ':' + (document.activeElement?.value ?? '')), await ch());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  out('after Enter', JSON.stringify(await c.textContent()), await ch());
  // (d) 送った後に外から行が消えてから markChangesSaved(changes)
  await edit('TK1-P010001', 'countQty', '6');
  await edit('TK1-P010002', 'countQty', '7');
  const r = await ev(() => { const g = window.__c2.grid(); const changes = g.getChanges(); window.__c2.server.deleteRows(['TK1-P010001']); try { g.markChangesSaved(changes); return 'ok'; } catch (e) { return 'throw ' + e.message; } });
  await page.waitForTimeout(200);
  out('(d)', r, await ch());
  // 元へ戻すと(行が消えたまま)
  await ev(() => window.__c2.server.restoreRow({ ...window.__c2.server.rows.get('TK1-P010002'), id: 'TK1-P010001', sku: 'P010001' }));
  await page.waitForTimeout(200);
  out('(d) restored', await ch());
  out(JSON.stringify(await checkMarks(page, 'misc3')));
  if (logs.length) out('logs', logs.join('\n'));
  await browser.close();
})();
