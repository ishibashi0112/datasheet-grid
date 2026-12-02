// 最小の再現(min.html。Tailwind なし)
const { chromium } = require('playwright');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 600, height: 400 } });
  const logs = []; page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`)); page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  await page.goto(process.argv[2] || 'http://localhost:5643/min.html');
  await page.waitForSelector('[data-ssg-new-row]');
  const settle = () => sleep(250);
  const ev = (fn, a) => page.evaluate(fn, a);
  // 1. 行番号の印の色
  console.log('1. 印の色:', JSON.stringify(await ev(() => { const h = document.querySelector('.ssg-row-header-cell--new'); return { color: getComputedStyle(h).color, weight: getComputedStyle(h).fontWeight, accent: getComputedStyle(document.querySelector('.ssg-root')).getPropertyValue('--ssg-accent') }; })));
  // 2. 入力行で Ctrl+D(上の行は「ぶどう」)
  await ev(() => window.grid.focusNewRow()); await settle();
  await page.keyboard.press('Control+d'); await settle();
  console.log('2. 入力行で Ctrl+D:', JSON.stringify(await ev(() => ({ state: document.querySelector('[data-ssg-new-row]').getAttribute('data-ssg-new-row'), rows: window.rows().length, text: document.querySelector('[data-ssg-new-row] [data-ssg-col-key="name"]').textContent }))));
  await page.keyboard.press('Control+;'); await settle();
  console.log('   比べる: 入力行で Ctrl+;(品名は text の列):', JSON.stringify(await ev(() => ({ state: document.querySelector('[data-ssg-new-row]').getAttribute('data-ssg-new-row'), text: document.querySelector('[data-ssg-new-row] [data-ssg-col-key="name"]').textContent }))));
  await page.keyboard.press('Escape'); await settle();
  // 3. 保存の流れ: 送る → 待つ間に足す → markChangesSaved(changes) → applyRows(今の行に返った行を重ねる, asSaved)
  await page.keyboard.type('A'); await page.keyboard.press('Enter'); await settle();
  const sent = await ev(() => { window.sent = window.grid.getChanges(); return window.sent.added.map((a) => a.row.name); });
  await page.keyboard.type('B'); await page.keyboard.press('Enter'); await settle(); // 待つ間に足した行
  console.log('3. 送った added:', JSON.stringify(sent), '待つ間の added:', JSON.stringify(await ev(() => window.grid.getChanges().added.map((a) => a.row.name))));
  await ev(() => {
    const g = window.grid; g.markChangesSaved(window.sent);
    const returned = new Map(window.sent.added.map((a) => [a.rowKey, { ...a.row, name: a.row.name.toLowerCase() }])); // サーバーが直した値
    g.applyRows((prev) => prev.map((r) => returned.get(r.id) ?? r), { asSaved: true });
  }); await settle();
  console.log('   保存の後の added:', JSON.stringify(await ev(() => window.grid.getChanges().added.map((a) => a.row.name))), '(期待: ["B"])', 'rows:', JSON.stringify(await ev(() => window.rows().map((r) => r.name))));
  console.log('--- console'); console.log(logs.join('\n'));
  await browser.close();
})();
