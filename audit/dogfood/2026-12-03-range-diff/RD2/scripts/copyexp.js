// コピー・エクスポート・合計・右クリックの取り消し・revertChanges() と削除の行
const { open, barText, shot } = require('./common');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await fetch(require('./common').BASE + '/api/inventory', { method: 'DELETE' });
  const { browser, page, logs } = await open('/');
  const cell = (rk, ck) => page.locator(`[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`).first();
  // SKU-0061〜SKU-0065(間に削除の SKU-0063)を SKU..Qty で選んでコピー
  await page.evaluate(() => window.__rd2.grid().setScrollPosition({ top: 58 * 36 }));
  await sleep(400);
  await cell('SKU-0061', 'sku').click();
  await cell('SKU-0065', 'qty').click({ modifiers: ['Shift'] });
  await sleep(200);
  console.log('selection chips:', await page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip')].map((e) => e.textContent).filter((t) => /Range|cell/i.test(t)).join(' | ')));
  await page.keyboard.press('Control+c');
  await sleep(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  console.log('clipboard lines:', clip.split('\n').length, JSON.stringify(clip.split('\n').map((l) => l.split('\t')[0])));
  await shot(page, 'copy-range');
  // ↓ で削除の行を飛ばすか
  await cell('SKU-0062', 'qty').click();
  await page.keyboard.press('ArrowDown');
  await sleep(150);
  console.log('ArrowDown from SKU-0062 ->', JSON.stringify(await page.evaluate(() => window.__rd2.grid().getActiveCell())), await page.evaluate(() => document.querySelector('.ssg-body-cell--active, [data-ssg-active]')?.closest('[data-row-key]')?.dataset.rowKey));
  // エクスポート
  const exp = await page.evaluate(() => {
    const g = window.__rd2.grid();
    const d = g.getExportData();
    const csv = g.exportCsv();
    const keys = new Set(window.__rd2.rows().map((r) => r.sku));
    const rmKeys = window.__rd2.baseline().filter((r) => !keys.has(r.sku)).map((r) => r.sku);
    const text = JSON.stringify(d);
    return { kind: typeof d, rows: d.rows?.length, rowKinds: d.rowKinds ? [...new Set(d.rowKinds)] : null, removedInData: rmKeys.filter((k) => text.includes(`"${k}"`)), csvLines: typeof csv === 'string' ? csv.split('\n').length : typeof csv, removedInCsv: typeof csv === 'string' ? rmKeys.filter((k) => csv.includes(k)) : null };
  });
  console.log('export:', JSON.stringify(exp));
  // 合計行
  const tot = await page.evaluate(() => {
    const t = [...document.querySelectorAll('[class*="total"]')].find((e) => e.querySelector('[data-ssg-col-key="qty"]'));
    const q = t?.querySelector('[data-ssg-col-key="qty"]')?.textContent;
    const sum = window.__rd2.rows().reduce((s, r) => s + (r.qty ?? 0), 0);
    return { totalText: q, sumRows: sum };
  });
  console.log('total qty:', JSON.stringify(tot));
  // 右クリック: 変更のセル
  await page.evaluate(() => window.__rd2.grid().setScrollPosition({ top: 0 }));
  await sleep(300);
  await cell('SKU-0016', 'qty').click({ button: 'right' });
  await sleep(300);
  console.log('ctx menu (changed cell):', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((e) => e.textContent.trim()))));
  await shot(page, 'ctxmenu');
  await page.getByRole('menuitem', { name: 'Revert this cell' }).click();
  await sleep(300);
  console.log('after revert cell: SKU-0016 qty =', await page.evaluate(() => window.__rd2.rows().find((r) => r.sku === 'SKU-0016').qty), 'bar:', await barText(page));
  // 削除の行の上の右クリック
  await page.evaluate(() => window.__rd2.grid().setScrollPosition({ top: 58 * 36 }));
  await sleep(300);
  await page.locator('[data-row-key="SKU-0063"].ssg-body-row--removed [data-ssg-col-key="qty"]').first().click({ button: 'right' });
  await sleep(300);
  console.log('ctx menu (removed row):', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((e) => e.textContent.trim()))));
  await page.keyboard.press('Escape');
  // 追加の行(SKU-1205 など途中の行)
  const addedKey = await page.evaluate(() => { const b = new Set(window.__rd2.baseline().map((r) => r.sku)); return window.__rd2.rows().find((r) => !b.has(r.sku)).sku; });
  const vi = await page.evaluate((k) => window.__rd2.grid().getViewRowIndex(k), addedKey);
  await page.evaluate((v) => window.__rd2.grid().scrollToRow?.(v) , vi);
  await page.evaluate((v) => window.__rd2.grid().setScrollPosition({ top: Math.max(0, v - 3) * 36 }), vi);
  await sleep(400);
  await page.locator(`[data-row-key="${addedKey}"] [data-ssg-col-key="name"]`).first().click({ button: 'right' });
  await sleep(300);
  console.log(`ctx menu (added row ${addedKey} @${vi}):`, JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].map((e) => e.textContent.trim()))));
  await page.keyboard.press('Escape');
  // revertChanges(): 先月の値へ全部戻す
  const t0 = Date.now();
  await page.evaluate(() => window.__rd2.grid().revertChanges());
  await sleep(500);
  const rv = await page.evaluate(() => {
    const rows = window.__rd2.rows(), base = window.__rd2.baseline();
    return { len: rows.length, sameOrder: rows.map((r) => r.sku).join() === base.map((r) => r.sku).join(), sameValues: JSON.stringify(rows) === JSON.stringify(base) };
  });
  console.log('revertChanges():', JSON.stringify(rv), Date.now() - t0, 'ms', 'bar:', await barText(page), 'save btn:', await page.textContent('[data-testid=save]'));
  await page.keyboard.press('Control+z');
  await sleep(500);
  console.log('after Ctrl+Z (focus on grid?):', await page.evaluate(() => document.activeElement?.className), 'bar:', await barText(page));
  await page.evaluate(() => window.__rd2.grid().undo());
  await sleep(500);
  console.log('after handle.undo():', 'bar:', await barText(page), 'rows', await page.evaluate(() => window.__rd2.rows().length));
  console.log(logs.join('\n'));
  await browser.close();
})();
