// 入力行と Excel のキー・並べ替え・絞り込みの組み合わせ(100,000 行)
const { open, shot, sleep, frames, changes, cell, newRowCell } = require('./lib.cjs');
const base = process.argv[2] || 'http://localhost:5643/';
(async () => {
  const { browser, page, logs } = await open(base);
  const settle = async () => { await frames(page, 3); await sleep(150); };
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const st = async (label) => {
    const s = await ev(() => ({ len: window.__e3.rows().length, cnt: window.__e3.rowsChangeCount, cr: window.__e3.createRowCount, nr: document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row') ?? null, active: window.__e3.grid().getActiveCell(), sel: window.__e3.grid().getSelection() }));
    const c = await changes(page);
    console.log(`[${label}]`, JSON.stringify(s), JSON.stringify({ added: c.addedCount, rows: c.rowCount, cells: c.cellCount, removed: c.removedCount }));
    return { s, c };
  };
  const draftValues = () => ev(() => [...document.querySelectorAll('[data-ssg-new-row] [data-ssg-col-key]')].map((e) => `${e.getAttribute('data-ssg-col-key')}=${e.textContent}`).filter((x) => !x.endsWith('=')).join(' | '));

  // 1. Ctrl+↓ / Ctrl+End / PageDown で入力行へ行けるか
  await cell(page, 0, 'name').click();
  await page.keyboard.press('Control+ArrowDown'); await settle();
  await st('Ctrl+↓');
  await page.keyboard.press('ArrowDown'); await settle();
  await st('Ctrl+↓ の後の ↓');
  await page.keyboard.press('PageUp'); await settle();
  await page.keyboard.press('PageDown'); await page.keyboard.press('PageDown'); await settle();
  await st('PageDown ×2');
  await page.keyboard.press('Control+Shift+Home'); await settle();
  await st('入力行から Ctrl+Shift+Home');
  await page.keyboard.press('Escape');

  // 2. Excel から 10 行を入力行へ貼る
  const tsv = Array.from({ length: 10 }, (_, i) => [`x-${i}`, `貼った品目${i}`, '文具', '大阪', `Z-0${i}-01`, '個'].join('\t')).join('\r\n') + '\r\n';
  await ev((t) => navigator.clipboard.writeText(t), tsv);
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  const before = await st('貼る前');
  await page.keyboard.press('Control+v'); await settle();
  const after = await st('10 行貼った後');
  const pasted = await ev(() => window.__e3.rows().slice(-10).map((r) => [r.code, r.name, r.category, r.warehouse, r.location, r.unit].join(',')));
  console.log('  貼った行:', pasted.slice(0, 3), '…', pasted.at(-1));
  console.log('  onRowsChange 回数の差', after.s.cnt - before.s.cnt, 'createRow の差', after.s.cr - before.s.cr);
  await shot(page, 'flow2-paste10.png');
  await page.keyboard.press('Control+z'); await settle();
  await st('貼り付けを元に戻す');
  await page.keyboard.press('Control+y'); await settle();
  await st('やり直す');

  // 3. 入力行で Ctrl+D / Ctrl+; / Shift+Space / Ctrl+Space
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  const staffCol = await ev(() => window.__e3.grid().getColIndex('staff'));
  await ev((c) => window.__e3.grid().setActiveCell({ row: window.__e3.grid().getActiveCell().row, col: c }, { scrollIntoView: true }), staffCol); await settle();
  await page.keyboard.press('ArrowUp'); await settle();
  await page.keyboard.press('Enter'); await page.keyboard.type('佐'); await sleep(300); await page.keyboard.press('Enter'); await settle();
  await st('上の行の担当者を入れた(Enter で入力行へ)');
  await page.keyboard.press('Control+d'); await settle();
  await st('入力行で Ctrl+D');
  console.log('  入力行の値:', await draftValues());
  const dateCol = await ev(() => window.__e3.grid().getColIndex('countedAt'));
  await ev((c) => window.__e3.grid().setActiveCell({ row: window.__e3.grid().getActiveCell().row, col: c }), dateCol); await settle();
  await page.keyboard.press('Control+;'); await settle();
  await st('入力行で Ctrl+;');
  console.log('  入力行の値:', await draftValues());
  await page.keyboard.press('Shift+Space'); await settle();
  await st('入力行で Shift+Space');
  await page.keyboard.press('Control+Space'); await settle();
  const cs = await st('入力行で Ctrl+Space');
  await page.keyboard.press('Escape'); await settle();
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  await page.keyboard.press('Escape'); await settle();
  await st('入力行で Escape(下書きを捨てる)');

  // 4. 切り取り → 入力行へ貼る(行を移す)
  await ev(() => window.__e3.grid().scrollToRow(0)); await settle();
  const codeCol = await ev(() => window.__e3.grid().getColIndex('name'));
  const src = await ev(() => window.__e3.rows().slice(5, 8).map((r) => [r.name, r.category]));
  await ev((c) => window.__e3.grid().selectRange({ start: { row: 5, col: c }, end: { row: 7, col: c + 1 } }), codeCol);
  await ev(() => window.__e3.grid().focus());
  await page.keyboard.press('Control+x'); await settle();
  await shot(page, 'flow2-cut.png');
  const b4 = await st('切り取った');
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  await page.keyboard.press('Tab'); await settle(); // 品名の列へ
  await page.keyboard.press('Control+v'); await settle();
  const a4 = await st('入力行へ貼った');
  const moved = await ev(() => ({ srcNow: window.__e3.rows().slice(5, 8).map((r) => [r.name, r.category]), dst: window.__e3.rows().slice(-3).map((r) => [r.code, r.name, r.category]) }));
  console.log('  元:', JSON.stringify(src), '→ 今の元:', JSON.stringify(moved.srcNow), '先:', JSON.stringify(moved.dst), 'onRowsChange 差', a4.s.cnt - b4.s.cnt);
  await page.keyboard.press('Control+z'); await settle();
  const u4 = await st('元に戻す');
  const restored = await ev(() => window.__e3.rows().slice(5, 8).map((r) => [r.name, r.category]));
  console.log('  戻した元:', JSON.stringify(restored));

  // 5. 下書きがあるまま並べ替え(Shift+見出し)・絞り込み
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  await page.keyboard.type('s-001');
  await page.keyboard.press('Tab'); await settle();
  await st('下書きを作った');
  const header = page.locator('[role=columnheader][data-ssg-col-key="name"], .ssg-header-cell[data-ssg-col-key="name"]').first();
  const hb = await header.boundingBox();
  await page.keyboard.down('Shift'); await page.mouse.click(hb.x + 30, hb.y + hb.height / 2); await page.keyboard.up('Shift');
  await sleep(800); await settle();
  await st('Shift+見出しで並べ替えた');
  console.log('  入力行の値:', await draftValues(), 'sort:', JSON.stringify(await ev(() => window.__e3.grid().getState().sort)));
  await page.getByPlaceholder('グローバルフィルター').click();
  await page.keyboard.type('大阪');
  await sleep(1500); await settle();
  await st('下書きのまま全体フィルター「大阪」');
  console.log('  入力行の値:', await draftValues(), 'バー:', await page.locator('.ssg-bar--bottom').textContent().catch(() => '?'));
  await shot(page, 'flow2-draft-filter.png');
  // 本体のセルを押す → 行になる → 大阪でないので見えなくなる
  await ev(() => window.__e3.grid().scrollToRow(0)); await settle();
  await page.locator('.ssg-body-row[data-row-index="0"] [data-ssg-col-key="note"]').click(); await settle();
  const f = await st('本体のセルを押した');
  const added = await ev(() => { const r = window.__e3.rows().at(-1); return { code: r.code, view: window.__e3.grid().getViewRowIndex(r.id) }; });
  console.log('  足した行:', JSON.stringify(added));
  // 絞り込みの間に入力行で足す(倉庫 = 大阪 と打つ)
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  await page.keyboard.type('s-002');
  const whCol = await ev(() => window.__e3.grid().getColIndex('warehouse'));
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
  await page.keyboard.type('大'); // select の頭出し
  await sleep(300);
  await page.keyboard.press('Enter'); await settle(); // 候補の確定
  await st('倉庫を選んだ(下書き?)');
  console.log('  入力行の値:', await draftValues());
  await page.keyboard.press('Enter'); await settle();
  const g = await st('Enter');
  const added2 = await ev(() => { const r = window.__e3.rows().at(-1); return { code: r.code, wh: r.warehouse, view: window.__e3.grid().getViewRowIndex(r.id) }; });
  console.log('  足した行:', JSON.stringify(added2));
  await shot(page, 'flow2-filter-added.png');
  await page.getByPlaceholder('グローバルフィルター').fill(''); await sleep(1200);
  await ev(() => window.__e3.grid().applyState({ sort: [] })); await settle();

  console.log('--- console');
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
