const { chromium } = require('playwright');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 800, height: 400 } });
  const logs = [];
  page.on('console', (m) => { if (!m.text().includes('[vite]') && !m.text().includes('DevTools')) logs.push(m.type() + ': ' + m.text()); });
  await page.goto(BASE + 'min.html');
  await page.waitForSelector('.ssg-body-cell');
  const ev = (fn, a) => page.evaluate(fn, a);
  const ch = () => ev(() => { const c = window.__min.grid().getChanges(); return JSON.stringify(c.rows.map((r) => [r.rowKey, r.columnKeys.map((k) => `${k}=${JSON.stringify(r.row[k])}<-${JSON.stringify(r.original[k])}`)])); });
  const edit = async (id, col, text) => { const c = page.locator(`.ssg-body-row[data-row-key="${id}"] .ssg-body-cell[data-ssg-col-key="${col}"]`).first(); await c.click(); await page.keyboard.press('F2'); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(150); };
  await edit('a', 'memo', '  x  ');
  await edit('b', 'memo', '  y  ');
  out('edited', await ch());
  // a: 逆の順(差し替え → 保存済み)
  await ev(() => { const g = window.__min.grid(); const changes = g.getChanges(); window.__min.setRows((p) => p.map((r) => (r.id === 'a' ? { ...r, memo: 'x' } : r))); window.__changesA = changes; });
  await page.waitForTimeout(150);
  await ev(() => window.__min.grid().markChangesSaved({ ...window.__changesA, rows: window.__changesA.rows.filter((r) => r.rowKey === 'a') }));
  await page.waitForTimeout(150);
  out('a reverse order:', await ch());
  // b: ドキュメントの順
  await ev(() => { const g = window.__min.grid(); const changes = g.getChanges(); g.markChangesSaved({ ...changes, rows: changes.rows.filter((r) => r.rowKey === 'b') }); window.__min.setRows((p) => p.map((r) => (r.id === 'b' ? { ...r, memo: 'y' } : r))); });
  await page.waitForTimeout(150);
  out('b doc order:', await ch());
  out('logs', logs.join('\n'));
  await browser.close();
})();
