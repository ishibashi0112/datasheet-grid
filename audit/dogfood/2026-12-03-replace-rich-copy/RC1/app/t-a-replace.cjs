// シナリオ A: 取引先の「(株)」→「株式会社」を 1 件ずつ置換・元に戻す・すべて置換
const h = require('./h.cjs');
const fs = require('fs');
(async () => {
  const { browser, page, logs } = await h.open();
  const out = [];
  const log = (...a) => { const s = a.map(x => typeof x === 'string' ? x : JSON.stringify(x)).join(' '); out.push(s); console.log(s); };
  const before = await h.rows(page);
  const cnt = (rs, q) => rs.reduce((n, r) => n + (r.customer.includes(q) ? 1 : 0) + (r.note.includes(q) ? 1 : 0), 0);
  log('期待の当たり (株):', cnt(before, '(株)'), ' 全角（株）:', cnt(before, '（株）'));
  await h.clickCell(page, 'SO-26-00002', 'customer');
  await page.keyboard.press('Control+h');
  await page.keyboard.type('(株)');
  await page.waitForTimeout(600);
  const count = async () => page.evaluate(() => document.querySelector('.ssg-find-bar-count')?.textContent);
  const msg = async () => page.evaluate(() => document.querySelector('.ssg-find-bar-message')?.textContent);
  const active = async () => page.evaluate(() => { const a = document.querySelector('[aria-selected="true"]'); return a ? a.closest('[data-row-key]').dataset.rowKey + ':' + a.dataset.ssgColKey : null; });
  log('件数表示:', await count(), 'アクティブ:', await active());
  await page.locator('input[aria-label="置換後の文字"]').click();
  log('クリック後のフォーカス:', await page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent));
  await page.keyboard.type('株式会社');
  const rc0 = await page.evaluate(() => window.__rc1RowsChanges || 0);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  let r1 = await h.rows(page);
  const diff = (a, b) => { const d = []; for (let i = 0; i < a.length; i++) for (const k of Object.keys(a[i])) if (a[i][k] !== b[i][k]) d.push(`${a[i].id}.${k}: ${JSON.stringify(a[i][k])} → ${JSON.stringify(b[i][k])}`); return d; };
  log('Enter 1 回目の差分:', diff(before, r1), 'onRowsChange 回数:', (await page.evaluate(() => window.__rc1RowsChanges)) - rc0);
  log('件数表示:', await count(), 'メッセージ:', await msg(), 'アクティブ:', await active());
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  // 「置換」ボタンを押す
  await page.locator('.ssg-find-bar-text-btn', { hasText: /^置換$/ }).click();
  await page.waitForTimeout(400);
  let r2 = await h.rows(page);
  log('3 回置換後の差分:', diff(before, r2));
  log('件数表示:', await count(), 'メッセージ:', await msg(), 'アクティブ:', await active());
  log('getChanges:', await h.changes(page).then(c => ({ rowCount: c.rowCount, cellCount: c.cellCount, rows: c.rows.map(r => r.k + ':' + r.cols.join(',')) })));
  log('バッジ:', await page.locator('[data-testid=unsaved-badge]').textContent());
  await h.shot(page, 'a-after-3-replace');
  // 元に戻す (Ctrl+Z) — フォーカスは検索バーの中。グリッドへ戻すため Esc ではなく、セルをクリック?
  // まず検索バーの中で Ctrl+Z を押したらどうなるか
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  let r3 = await h.rows(page);
  log('置換後の欄で Ctrl+Z の後の差分:', diff(before, r3), '置換後の欄の値:', await page.locator('input[aria-label="置換後の文字"]').inputValue());
  // グリッドのセルをクリックして Ctrl+Z
  await h.clickCell(page, 'SO-26-00005', 'item');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);
  let r4 = await h.rows(page);
  log('グリッドで Ctrl+Z 1 回の後の差分:', diff(before, r4));
  log('getChanges:', await h.changes(page).then(c => ({ rowCount: c.rowCount, cellCount: c.cellCount })));
  log('検索バーは開いている?', await page.locator('.ssg-find-bar').count(), '件数:', await count());
  // すべて置換
  await page.locator('.ssg-find-bar-text-btn', { hasText: 'すべて置換' }).click();
  const t0 = Date.now();
  await page.waitForFunction(() => /置換/.test(document.querySelector('.ssg-find-bar-message')?.textContent || ''), null, { timeout: 10000 });
  log('すべて置換の時間(ms):', Date.now() - t0);
  await page.waitForTimeout(500);
  let r5 = await h.rows(page);
  const d5 = diff(before, r5);
  log('すべて置換後の差分の数:', d5.length, '残る (株):', cnt(r5, '(株)'), '株式会社 に変わったか例:', d5.slice(0, 4));
  log('件数表示:', await count(), 'メッセージ:', await msg());
  const ch = await h.changes(page);
  log('getChanges:', { rowCount: ch.rowCount, cellCount: ch.cellCount });
  // getChanges の照合: 差分のセルと一致するか
  const diffCells = new Set(d5.map(s => s.split(':')[0]));
  const chCells = new Set(ch.rows.flatMap(r => r.cols.map(c => `${r.k}.${c}`)));
  const missing = [...diffCells].filter(x => !chCells.has(x)); const extra = [...chCells].filter(x => !diffCells.has(x));
  log('getChanges と差分の照合: 漏れ', missing.length, '余分', extra.length, missing.slice(0,3), extra.slice(0,3));
  // original は元の値か
  const origBad = ch.rows.filter(r => { const b = before.find(x => x.id === r.k); return r.cols.some(c => r.original[c] !== b[c]); });
  log('original が元の値でない行:', origBad.length);
  log('onRowsChange 合計回数:', await page.evaluate(() => window.__rc1RowsChanges));
  await h.shot(page, 'a-after-replace-all');
  // 元に戻す 1 回で全部戻るか
  await h.clickCell(page, 'SO-26-00005', 'item');
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(500);
  let r6 = await h.rows(page);
  log('すべて置換の後 Ctrl+Z 1 回の差分の数:', diff(before, r6).length, diff(before, r6).slice(0, 5));
  log('getChanges:', await h.changes(page).then(c => ({ rowCount: c.rowCount, cellCount: c.cellCount })));
  await page.keyboard.press('Control+Shift+z');
  await page.waitForTimeout(500);
  let r7 = await h.rows(page);
  log('やり直し後の差分の数:', diff(before, r7).length);
  log('logs:', logs);
  fs.writeFileSync(__dirname + '/../out-a.txt', out.join('\n'));
  await browser.close();
})();
