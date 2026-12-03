// ガイドのボタン(openFind → replaceAll)で一括置換 → 保存(失敗 → 成功)→ 元に戻す
const L = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5663/';
(async () => {
  const { browser, page, logs } = await L.open(url);
  const msg = () => page.locator('[data-testid=message]').textContent().catch(() => '');
  await page.locator('[data-testid=fix-makers]').click();
  await page.waitForFunction(() => /件を置換/.test(document.querySelector('[data-testid=message]')?.textContent ?? ''), null, { timeout: 60000 });
  console.log('button result:', await msg(), '| bar msg:', await page.locator('.ssg-find-bar-message').textContent().catch(() => '-'));
  console.log('save label', await page.locator('[data-testid=save]').textContent());
  // 失敗させる
  await page.evaluate(() => { window.__failNext = true; window.__gc0 = performance.now(); });
  await page.locator('[data-testid=save]').click();
  await page.waitForFunction(() => /失敗/.test(document.querySelector('[data-testid=message]')?.textContent ?? ''), null, { timeout: 20000 });
  console.log('after fail:', await msg(), '|', await page.locator('[data-testid=save]').textContent());
  const log1 = await page.evaluate(() => { const l = window.__serverLog.at(-1); const bad = l.payload.filter((p) => p.columnKeys.join() !== 'maker' || p.row.maker.includes('(株)')); return { n: l.payload.length, ok: l.ok, bad: bad.length }; });
  console.log('server log (fail)', log1);
  // 成功させる。待つ間に 1 セル直す
  await page.evaluate(() => { window.__failNext = false; });
  await page.locator('[data-testid=save]').click();
  await page.waitForTimeout(150);
  const c = page.locator('[data-row-key="1"] [data-ssg-col-key="spec"]').first();
  await c.dblclick(); await page.keyboard.press('Control+a'); await page.keyboard.type('XL'); await page.keyboard.press('Enter');
  await page.waitForFunction(() => /保存しました/.test(document.querySelector('[data-testid=message]')?.textContent ?? ''), null, { timeout: 20000 });
  await page.waitForTimeout(300);
  console.log('after save:', await msg(), '|', await page.locator('[data-testid=save]').textContent());
  const ver = await page.evaluate(() => {
    const rows = window.__rc3.rows(); let mismatch = 0; const samples = [];
    for (const r of rows) { const s = window.__serverRows.get(r.id); for (const k of Object.keys(r)) if (s[k] !== r[k]) { mismatch++; if (samples.length < 3) samples.push([r.id, k, s[k], r[k]]); } }
    const ch = window.__rc3.handle().getChanges();
    return { mismatch, samples, unsaved: [ch.rowCount, ch.cellCount, ch.rows.map((x) => `${x.rowKey}:${x.columnKeys}`).join(';')] };
  });
  console.log('server vs grid', JSON.stringify(ver));
  // 元に戻す(Spec の編集 → すべて置換 の順)
  await page.locator('[data-row-key="2"] [data-ssg-col-key="name"]').first().click();
  await page.keyboard.press('Control+z'); await page.waitForTimeout(400);
  await page.evaluate(() => { window.__u0 = performance.now(); });
  await page.keyboard.press('Control+z'); await page.waitForTimeout(1500);
  const after = await page.evaluate(() => { const ch = window.__rc3.handle().getChanges(); return { rowCount: ch.rowCount, cellCount: ch.cellCount, sample: ch.rows[0] && { key: ch.rows[0].rowKey, cols: ch.rows[0].columnKeys, row: ch.rows[0].row.maker, original: ch.rows[0].original.maker } }; });
  console.log('after 2 undo', JSON.stringify(after), '| label', await page.locator('[data-testid=save]').textContent());
  await L.shot(page, '17-after-undo-saved');
  console.log(logs.filter((l) => !/vite|DevTools/.test(l)).join('\n'));
  await browser.close();
})();
