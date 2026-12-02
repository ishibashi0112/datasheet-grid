const { open, sleep, frames, changes, cell } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open(process.argv[2] || 'http://localhost:5643/?rows=30');
  const settle = async () => { await frames(page, 3); await sleep(200); };
  const ev = (fn, a) => page.evaluate(fn, a);
  // 下書きを作る
  await ev(() => window.__e3.grid().focusNewRow()); await settle();
  await page.keyboard.type('ex-1'); await page.keyboard.press('Tab'); await settle();
  // Shift+↑ で範囲(入力行から上へ)
  await page.keyboard.press('Shift+ArrowUp'); await settle();
  console.log('入力行から Shift+↑:', JSON.stringify(await ev(() => ({ sel: window.__e3.grid().getSelection(), active: window.__e3.grid().getActiveCell(), nr: document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row'), len: window.__e3.rows().length }))));
  // 最後のデータの行から Shift+↓
  await ev(() => { const g = window.__e3.grid(); g.selectCell(28, 1); g.focus(); }); await settle();
  await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowDown'); await settle();
  console.log('最後の行の 1 つ上から Shift+↓ ×3:', JSON.stringify(await ev(() => ({ sel: window.__e3.grid().getSelection(), active: window.__e3.grid().getActiveCell() }))));
  console.log('  下部バー:', await page.locator('.ssg-bar--bottom').textContent());
  // Ctrl+A
  await page.keyboard.press('Control+a'); await settle();
  console.log('Ctrl+A:', JSON.stringify(await ev(() => window.__e3.grid().getSelection())));
  await page.keyboard.press('Control+c'); await settle();
  const clip = await ev(() => navigator.clipboard.readText());
  console.log('  コピーの行数:', clip.split(/\r?\n/).filter(Boolean).length, '最後の行:', clip.split(/\r?\n/).filter(Boolean).at(-1).slice(0, 40));
  // エクスポート
  const csv = await ev(() => window.__e3.grid().exportCsv());
  console.log('exportCsv の行数(見出し込み):', csv.split(/\r?\n/).filter(Boolean).length);
  // 下書きのまま行番号の全選択チェック
  await page.locator('.ssg-header-row .ssg-row-checkbox, [role=columnheader] .ssg-row-checkbox').first().click().catch(() => console.log('全選択のチェックが見つからない'));
  await settle();
  console.log('全選択の後の選んだ行の数:', await ev(() => window.__e3.grid().getSelectedRowCount()), 'rows', await ev(() => window.__e3.rows().length), 'nr', await ev(() => document.querySelector('[data-ssg-new-row]')?.getAttribute('data-ssg-new-row')));
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
