const { chromium } = require('playwright');
const BASE = process.env.BASE ?? 'http://localhost:5622/';
const out = (...a) => console.log(...a);
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 800, height: 400 } });
  const logs = [];
  page.on('console', (m) => { if (!m.text().includes('[vite]') && !m.text().includes('DevTools')) logs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await page.goto(BASE + 'min.html');
  await page.waitForSelector('.ssg-body-cell');
  const ev = (fn, a) => page.evaluate(fn, a);
  const ch = () => ev(() => { const c = window.__min.grid().getChanges(); return JSON.stringify({ n: c.rowCount, cells: c.cellCount, rows: c.rows.map((r) => [r.rowKey, r.columnKeys]) }); });
  const edit = async (id, col, text) => { const c = page.locator(`.ssg-body-row[data-row-key="${id}"] .ssg-body-cell[data-ssg-col-key="${col}"]`).first(); await c.click(); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(150); };
  const marks = () => ev(() => [...document.querySelectorAll('.ssg-body-cell--unsaved')].map((c) => c.closest('[data-row-key]').getAttribute('data-row-key') + '/' + c.getAttribute('data-ssg-col-key')).join(','));
  // (a) 足した行
  await ev(() => window.__min.setRows((p) => [...p, { id: 'd', name: '新しい行', qty: null, memo: '' }]));
  await page.waitForTimeout(200);
  out('(a) after add:', await ch());
  await edit('d', 'qty', '9');
  out('(a) edit added row:', await ch(), 'marks', await marks());
  // (b) 列を外す
  await edit('a', 'memo', 'xyz');
  out('(b) edit memo:', await ch(), 'marks', await marks());
  await ev(() => window.__min.setCols(window.__min.all.filter((c) => c.key !== 'memo')));
  await page.waitForTimeout(200);
  out('(b) memo column removed:', await ch(), 'rowheader dots', await ev(() => document.querySelectorAll('.ssg-row-header-cell--unsaved').length));
  await ev(() => window.__min.setCols(window.__min.all));
  await page.waitForTimeout(200);
  out('(b) memo column back:', await ch(), 'marks', await marks());
  // (c) 隠した列
  await ev(() => window.__min.setCols(window.__min.all.map((c) => (c.key === 'memo' ? { ...c, hidden: true } : c))));
  await page.waitForTimeout(200);
  out('(c) memo hidden:', await ch());
  out('logs', logs.join('\n'));
  await browser.close();
})();
