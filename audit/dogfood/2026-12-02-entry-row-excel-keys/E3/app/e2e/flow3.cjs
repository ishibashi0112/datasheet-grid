// 入力行の細かい組み合わせ: Ctrl+Enter / 元に戻す / 再読込 / Delete / 検査
const { open, sleep, frames, changes, cell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'http://localhost:5643/?rows=1000');
  const settle = async () => { await frames(page, 3); await sleep(200); };
  const ev = (fn, a) => page.evaluate(fn, a);
  const st = async (label) => {
    const s = await ev(() => ({ len: window.__e3.rows().length, cnt: window.__e3.rowsChangeCount, nr: document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row') ?? null, vals: [...document.querySelectorAll('[data-ssg-new-row] [data-ssg-col-key]')].map((e) => `${e.getAttribute('data-ssg-col-key')}=${e.textContent}`).filter((x) => !x.endsWith('=') && !/unit=|bookQty=|status=/.test(x)).join(' | '), active: window.__e3.grid().getActiveCell(), editing: !!document.querySelector('.ssg-cell-editor-input, .ssg-root [class*="editor"] input, .ssg-root textarea') }));
    const c = await changes(page);
    console.log(`[${label}]`, JSON.stringify(s), JSON.stringify({ added: c.added.map((a) => a.code || a.name) }));
  };
  // a. 入力行で Ctrl+Enter(1 セル)
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  await page.keyboard.type('ce-1');
  await page.keyboard.press('Control+Enter'); await settle();
  await st('a. 入力行のエディタで Ctrl+Enter');
  await page.keyboard.press('Escape'); await settle();
  await st('a. Escape');
  // b. 足した後、下書きがあるまま Ctrl+Z
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  await page.keyboard.type('u-1'); await page.keyboard.press('Enter'); await settle();
  await page.keyboard.press('Home');
  await page.keyboard.type('u-2'); await page.keyboard.press('Tab'); await settle();
  await st('b. u-1 を足し、u-2 は下書き');
  await page.keyboard.press('Control+z'); await settle();
  await st('b. 下書きのまま Ctrl+Z');
  await page.keyboard.press('Control+z'); await settle();
  await st('b. もう一度 Ctrl+Z');
  await page.keyboard.press('Control+y'); await settle();
  await st('b. Ctrl+Y');
  // c. 下書きがあるまま外から差し替え(再読込 = applyRows asSaved)
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  await page.keyboard.press('Home'); await page.keyboard.type('r-1'); await page.keyboard.press('Tab'); await settle();
  await st('c. 下書き r-1');
  await ev(async () => { const fresh = await window.__e3.server.fetchAll(); window.__e3.grid().applyRows(fresh, { asSaved: true }); }); await settle(); await sleep(900);
  await st('c. applyRows(サーバーの全件, asSaved) の後');
  await ev(() => window.__e3.grid().applyRows((prev) => prev.map((r) => ({ ...r })), { undoable: false })); await settle();
  await st('c. applyRows(写し, undoable:false) の後');
  // d. 下書きのセルを Delete で空に → 空の入力行に戻る?
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  await st('d. focusNewRow');
  await page.keyboard.press('Delete'); await settle();
  await st('d. 品番を Delete');
  await page.keyboard.press('Enter'); await settle();
  await st('d. Enter(空の下書き?)');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); await settle();
  await st('d. Escape ×2');
  // e. 検査: 実棚数に -5 を打つ(min: 0)
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  await page.keyboard.type('v-1'); await page.keyboard.press('Tab');
  for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
  await page.keyboard.type('-5'); await page.keyboard.press('Tab'); await settle();
  await st('e. 実棚数に -5(下書き)');
  console.log('   検査の印:', await ev(() => [...document.querySelectorAll('[data-ssg-new-row] .ssg-body-cell')].filter((e) => /invalid/.test(e.className)).map((e) => e.getAttribute('data-ssg-col-key'))), 'getInvalidCells:', JSON.stringify(await ev(() => window.__e3.grid().getInvalidCells().map((c) => c.columnKey))));
  await page.keyboard.press('Enter'); await settle(); // Enter はエディタを開く(下書きで編集していない)
  await page.keyboard.press('Enter'); await settle();
  await st('e. Enter → Enter');
  console.log('   getInvalidCells:', JSON.stringify(await ev(() => window.__e3.grid().getInvalidCells().map((c) => `${c.rowKey}:${c.columnKey}`))));
  console.log('--- console'); console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
