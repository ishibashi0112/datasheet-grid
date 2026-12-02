// 入力行で Ctrl+D / Ctrl+R(上の行 / 左の列を写す)
const { open, sleep, frames } = require('./lib.cjs');
(async () => {
  const { browser, page } = await open(process.argv[2] || 'http://localhost:5643/?rows=30');
  const settle = async () => { await frames(page, 3); await sleep(150); };
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const nrState = () => ev(() => ({ nr: document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'), vals: [...document.querySelectorAll('[data-ssg-new-row] [data-ssg-col-key]')].map((e) => `${e.getAttribute('data-ssg-col-key')}=${e.textContent}`).filter((x) => !x.endsWith('=')).join(' | '), len: window.__e3.rows().length, cnt: window.__e3.rowsChangeCount, cr: window.__e3.createRowCount }));
  const lastRow = await ev(() => window.__e3.rows().at(-1));
  console.log('上の行(最後のデータの行):', lastRow.staff, lastRow.status, lastRow.name);
  const staffCol = await ev(() => window.__e3.grid().getColIndex('staff'));
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  await ev((c) => { const g = window.__e3.grid(); g.setActiveCell({ row: g.getActiveCell().row, col: c }, { scrollIntoView: true }); g.focus(); }, staffCol); await settle();
  console.log('active', JSON.stringify(await ev(() => window.__e3.grid().getActiveCell())));
  await page.keyboard.press('Control+d'); await settle();
  console.log('入力行の 担当者 で Ctrl+D:', JSON.stringify(await nrState()));
  const nameCol = await ev(() => window.__e3.grid().getColIndex('name'));
  await ev((c) => { const g = window.__e3.grid(); g.setActiveCell({ row: g.getActiveCell().row, col: c }); g.focus(); }, nameCol); await settle();
  await page.keyboard.press('Control+d'); await settle();
  console.log('入力行の 品名 で Ctrl+D:', JSON.stringify(await nrState()));
  // 下書きにしてから Ctrl+D
  await page.keyboard.press('Home'); await page.keyboard.type('q-1'); await page.keyboard.press('Tab'); await settle();
  console.log('下書き:', JSON.stringify(await nrState()));
  await page.keyboard.press('Control+d'); await settle();
  console.log('下書きの 品名 で Ctrl+D:', JSON.stringify(await nrState()));
  await page.keyboard.press('Control+r'); await settle();
  console.log('下書きの 品名 で Ctrl+R:', JSON.stringify(await nrState()));
  // 比べる: ふつうの最後のデータの行で Ctrl+D
  await page.keyboard.press('ArrowUp'); await settle();
  console.log('active', JSON.stringify(await ev(() => window.__e3.grid().getActiveCell())), JSON.stringify(await nrState()));
  const before = await ev(() => window.__e3.rows().at(-1).name);
  await page.keyboard.press('Control+d'); await settle();
  const after = await ev(() => ({ name: window.__e3.rows().at(-1).name, above: window.__e3.rows().at(-2).name }));
  console.log('最後のデータの行で Ctrl+D:', before, '→', JSON.stringify(after));
  await browser.close();
})();
