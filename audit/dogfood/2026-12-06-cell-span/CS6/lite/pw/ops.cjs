// /lite(結合 + ページ送り)の操作の点検
const { chromium } = require('playwright');
const fs = require('fs');
const port = process.argv[2] || '5766';
const shots = process.argv[3] || 'shots';
fs.mkdirSync(shots, { recursive: true });

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 760 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: `http://127.0.0.1:${port}` });
  const page = await ctx.newPage();
  const consoleLogs = [];
  page.on('console', (m) => { const t = m.text(); if (!t.includes('[vite]') && !t.includes('DevTools')) consoleLogs.push(`[${m.type()}] ${t}`); });
  page.on('pageerror', (e) => consoleLogs.push(`[pageerror] ${e.message}`));
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForTimeout(1000);
  let n = 0;
  const out = (title, v) => console.log(`\n## ${title}\n${typeof v === 'string' ? v : JSON.stringify(v)}`);
  const log = () => page.evaluate(() => window.__log.splice(0));
  const active = () => page.evaluate(() => {
    const a = window.__grid.getActiveCell();
    if (!a) return null;
    return { ...a, rowKey: window.__grid.getRowKey(a.row) };
  });
  const sel = () => page.evaluate(() => window.__grid.getSelection());
  const shot = async (name) => page.screenshot({ path: `${shots}/${String(++n).padStart(2, '0')}-${name}.png` });
  const box = (rowKey, colKey) => page.locator(`.ssg-body-row[data-row-key="${rowKey}"] [data-ssg-col-key="${colKey}"]`).first().boundingBox({ timeout: 3000 });
  const clickAt = async (rowKey, colKey, dx, dy, opts = {}) => {
    const b = await box(rowKey, colKey);
    const x = b.x + b.width * dx;
    const y = b.y + b.height * dy;
    const hit = await page.evaluate(([x, y]) => {
      const el = document.elementFromPoint(x, y);
      const c = el?.closest('[data-ssg-col-key]');
      return `${c?.closest('[data-row-key]')?.getAttribute('data-row-key')}/${c?.getAttribute('data-ssg-col-key')}`;
    }, [x, y]);
    if (opts.shift) await page.keyboard.down('Shift');
    await page.mouse.click(x, y, { clickCount: opts.clickCount ?? 1 });
    if (opts.shift) await page.keyboard.up('Shift');
    await page.waitForTimeout(120);
    return hit;
  };
  const key = async (...keys) => {
    for (const k of keys) {
      await page.keyboard.press(k);
      await page.waitForTimeout(80);
    }
  };
  const clip = () => page.evaluate(async () => navigator.clipboard.readText());

  // 1. 結合のいろいろな所を押す(日付 s1..s3 の結合 = 高さ 108px)
  for (const [dx, dy, label] of [[0.5, 0.1, '上'], [0.5, 0.5, '真ん中'], [0.5, 0.97, '下の端'], [0.05, 0.5, '左の端'], [0.97, 0.8, '右下']]) {
    const hit = await clickAt('s1', 'date', dx, dy);
    out(`日付の結合の${label}を押す`, { hit, active: await active(), log: await log() });
  }
  // 倉庫の結合(s2..s3)の下の行の所
  const hitW = await clickAt('s2', 'warehouse', 0.5, 0.8);
  out('倉庫の結合の下の行を押す', { hit: hitW, active: await active() });
  await shot('click-span');

  // 2. キーで結合に入って出る(3 行目の時間帯から左へ 2 回、右へ 2 回)
  await clickAt('s3', 'time', 0.5, 0.5);
  await key('ArrowLeft');
  const a1 = await active();
  await key('ArrowLeft');
  const a2 = await active();
  await key('ArrowRight');
  const a3 = await active();
  await key('ArrowRight');
  const a4 = await active();
  out('3 行目の時間帯 → ← ← → →', { a1, a2, a3, a4 });
  await key('ArrowUp');
  out('↑(時間帯の 2 行目へ)', await active());
  // 下へ: 日付の結合の中を下へ
  await clickAt('s1', 'date', 0.5, 0.2);
  await key('ArrowDown');
  const d1 = await active();
  await key('ArrowDown');
  const d2 = await active();
  out('日付の結合から ↓ ↓', { d1, d2 });
  await clickAt('s1', 'item', 0.5, 0.5);
  await key('PageDown');
  out('PageDown(1 ページの中)', await active());
  await key('Control+Home', 'Control+End');
  out('Ctrl+End', await active());
  await log();

  // 3. 範囲を Shift+クリック で広げる
  await clickAt('s3', 'qty', 0.5, 0.5);
  await clickAt('s5', 'warehouse', 0.5, 0.5, { shift: true });
  out('s3 数量 → Shift+クリック s5 倉庫', { sel: await sel(), active: await active() });
  await shot('shift-range');
  await key('Shift+ArrowUp');
  out('Shift+↑ で縮める', await sel());
  // ふつうのコピー
  await key('Control+c');
  await page.waitForTimeout(150);
  out('コピーした TSV', JSON.stringify(await clip()));

  // 4. 結合の倉庫を直す(F2 → 入れ直し)
  await clickAt('s2', 'warehouse', 0.5, 0.7);
  await key('F2', 'Control+a');
  await page.keyboard.type('大阪北倉庫');
  await key('Enter');
  await page.waitForTimeout(150);
  out('結合の倉庫を直す', { log: await log(), active: await active() });
  await shot('edit-span');
  await key('Control+z');
  await page.waitForTimeout(150);
  out('元に戻す', await log());
  await key('Control+y');
  await page.waitForTimeout(150);
  out('やり直す', await log());

  // 5. Delete(結合の倉庫)
  await clickAt('s5', 'warehouse', 0.5, 0.3);
  await key('Delete');
  out('結合の倉庫で Delete', await log());
  await key('Control+z');
  await log();

  // 6. 結合の隠れた所への貼り付け(s1 の倉庫から 3 行)
  await page.evaluate(() => navigator.clipboard.writeText('名古屋倉庫\n福岡倉庫\n札幌倉庫'));
  await clickAt('s1', 'warehouse', 0.5, 0.5);
  await key('Control+v');
  await page.waitForTimeout(150);
  out('倉庫へ 3 行の貼り付け(2 行目と 3 行目は 1 つの結合)', await log());
  await shot('paste-hidden');
  await key('Control+z');
  await log();
  // 同じ値なら?
  await page.evaluate(() => navigator.clipboard.writeText('名古屋倉庫\n福岡倉庫\n福岡倉庫'));
  await clickAt('s1', 'warehouse', 0.5, 0.5);
  await key('Control+v');
  await page.waitForTimeout(150);
  out('同じ値の 3 行の貼り付け', await log());
  await key('Control+z');
  await log();

  // 7. 切り取り → 貼り付け(結合の倉庫を s4 へ)
  await clickAt('s2', 'warehouse', 0.5, 0.5);
  await key('Control+x');
  await page.waitForTimeout(100);
  out('切り取った TSV', JSON.stringify(await clip()));
  await clickAt('s4', 'warehouse', 0.5, 0.5);
  await key('Control+v');
  await page.waitForTimeout(150);
  out('切り取り → 貼り付け', await log());
  await shot('cut-paste');
  await key('Control+z');
  await log();

  // 8. 横の結合(休業の行)
  await page.getByRole('button', { name: 'ページ 2', exact: true }).click();
  await page.waitForTimeout(200);
  await log();
  const hitC = await clickAt('s14', 'qty', 0.5, 0.5).catch((e) => `ERR ${e.message}`);
  out('休業の行の数量の所を押す(横の結合の中)', { hit: hitC, active: await active() });
  const hitC2 = await clickAt('s14', 'time', 0.9, 0.5);
  out('休業の行の時間帯の右寄りを押す', { hit: hitC2, active: await active() });
  await clickAt('s13', 'item', 0.5, 0.5);
  await key('ArrowDown');
  const h1 = await active();
  await key('ArrowDown');
  const h2 = await active();
  await key('ArrowDown');
  const h3 = await active();
  out('s13 品名 → ↓ ↓ ↓(休業の行を通る)', { h1, h2, h3 });
  await clickAt('s14', 'warehouse', 0.5, 0.5);
  await key('Tab');
  const t1 = await active();
  await key('Tab');
  const t2 = await active();
  await key('Shift+Tab');
  const t3 = await active();
  out('s14 倉庫 → Tab Tab Shift+Tab', { t1, t2, t3 });
  await shot('colspan');

  // 9. ページを替えた後の選択と書き込み
  await page.getByRole('button', { name: 'ページ 1', exact: true }).click();
  await page.waitForTimeout(200);
  await clickAt('s8', 'warehouse', 0.5, 0.5);
  out('ページ 1 の s8 倉庫(s8-s9 の結合)', await active());
  await log();
  await page.getByRole('button', { name: 'ページ 2', exact: true }).click();
  await page.waitForTimeout(200);
  out('ページ 2 へ替えた後のアクティブセル', { active: await active(), sel: await sel(), log: await log() });
  await page.evaluate(() => window.__grid.focus());
  await key('F2', 'Control+a');
  await page.keyboard.type('神戸倉庫');
  await key('Enter');
  await page.waitForTimeout(150);
  out('ページ 2 で打って確定', { log: await log(), active: await active() });
  await shot('page2-edit');
  await key('Control+z');
  await page.waitForTimeout(150);
  out('元に戻す(ページ 2)', { log: await log(), pageInfo: await page.evaluate(() => window.__grid.getPageInfo()) });

  // 10. ページの境の結合(s10 はページ 1 の最後、s11/s12 と同じ日付)
  await page.getByRole('button', { name: 'ページ 1', exact: true }).click();
  await page.waitForTimeout(200);
  await log();
  await page.evaluate(() => navigator.clipboard.writeText('2026-12-24'));
  await clickAt('s10', 'date', 0.5, 0.5);
  await key('Control+v');
  await page.waitForTimeout(150);
  out('ページ 1 の最後の行 s10 の日付へ貼り付け(ページ 2 の s11/s12 と同じ日付だった)', await log());
  await key('Control+z');
  await log();

  // 11. 書き出し
  await page.getByRole('button', { name: 'ページ 2', exact: true }).click();
  await page.waitForTimeout(150);
  await page.locator('#btn-export-page').click();
  out('ページ 2 の getExportData({ scope: page, includeCellSpans })', await page.locator('#out').textContent());
  await page.locator('#btn-export-view').click();
  out('すべての getExportData({ includeCellSpans })', await page.locator('#out').textContent());
  out('exportCsv page', await page.evaluate(() => window.__grid.exportCsv({ scope: 'page' })));

  // 12. 表示件数を 20 へ
  await page.locator('.ssg-pager-size-select').selectOption('20');
  await page.waitForTimeout(200);
  out('表示件数 20 の後', { pageInfo: await page.evaluate(() => window.__grid.getPageInfo()), spans: await page.evaluate(() => [...document.querySelectorAll('.ssg-body-cell--spanned')].map((e) => `${e.closest('[data-row-key]').getAttribute('data-row-key')}/${e.getAttribute('data-ssg-col-key')} rs=${e.getAttribute('data-ssg-row-span')} cs=${e.getAttribute('data-ssg-col-span')}`)) });
  await shot('page-size-20');

  // 13. 並べ替え(担当)= /lite には列メニューが無いので applyState
  await page.evaluate(() => window.__grid.applyState({ sort: [{ columnKey: 'staff', direction: 'asc' }] }));
  await page.waitForTimeout(300);
  out('担当で並べ替えた後の結合', await page.evaluate(() => [...document.querySelectorAll('.ssg-body-cell--spanned')].slice(0, 12).map((e) => `${e.closest('[data-row-key]').getAttribute('data-row-key')}/${e.getAttribute('data-ssg-col-key')} rs=${e.getAttribute('data-ssg-row-span')} cs=${e.getAttribute('data-ssg-col-span')} ${e.textContent}`)));
  await shot('sorted');

  out('console', consoleLogs);
  await browser.close();
})();
