// 見た目の確認(dsf 2): 切り取りの点線・空の入力行・下書き・足した行の線・ダーク
const { open, shot, sleep, frames, cell } = require('./lib.cjs');
(async () => {
  const base = process.argv[2] || 'http://localhost:5643/?rows=40';
  const tag = process.argv[3] || '';
  const { browser, page, logs } = await open(base, { dsf: 2, viewport: { width: 1200, height: 700 } });
  const settle = async () => { await frames(page, 3); await sleep(250); };
  const ev = (fn, arg) => page.evaluate(fn, arg);
  if (tag.includes('dark')) { await page.getByLabel('ダーク').check(); await settle(); }
  // 切り取り
  await cell(page, 2, 'name').click();
  await page.keyboard.down('Shift'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('ArrowRight'); await page.keyboard.up('Shift');
  await page.keyboard.press('Control+x'); await settle();
  await shot(page, `vis${tag}-cut-selected.png`);
  await cell(page, 8, 'location').click(); await settle();
  await shot(page, `vis${tag}-cut-moved.png`);
  await page.keyboard.press('Escape');
  // 入力行: 空 / 下書き / 足した行
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  await shot(page, `vis${tag}-newrow-empty.png`);
  await page.keyboard.type('n-1'); await page.keyboard.press('Tab'); await settle();
  await shot(page, `vis${tag}-newrow-draft.png`);
  await page.keyboard.press('F2'); await settle();
  await shot(page, `vis${tag}-newrow-editor.png`);
  await page.keyboard.insertText('ドラフトの品名'); await page.keyboard.press('Enter'); await settle();
  await page.keyboard.type('n-2'); await page.keyboard.press('Enter'); await settle();
  await shot(page, `vis${tag}-added.png`);
  // 横にスクロールして固定列と入力行
  await ev(() => { const g = window.__e3.grid(); g.setScrollPosition({ left: 2000 }); }); await settle();
  await shot(page, `vis${tag}-added-scrolled.png`);
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
