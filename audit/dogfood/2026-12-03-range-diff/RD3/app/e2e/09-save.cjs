// 保存の流れ: 失敗 → 成功、待つ間の編集、サーバーの中身と rows の照合
const { open, shot, sleep } = require('./lib.cjs');
const bar = (page) => page.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.textContent);
(async () => {
  const { browser, page, logs } = await open({ query: process.env.Q ?? '' });
  await sleep(800);
  await page.evaluate(() => window.__app.server.setFailRate(0));
  await page.click('[data-testid=import-sample]');
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { timeout: 60000, polling: 100 });
  await sleep(500);
  // 1 回目は失敗させる
  await page.evaluate(() => window.__app.server.setFailNext(true));
  await page.click('[data-testid=save]');
  await page.waitForFunction(() => /保存できません/.test(document.querySelector('[data-testid=message]')?.textContent ?? ''), null, { timeout: 10000 });
  console.log('fail:', await page.textContent('[data-testid=message]'), '|', await bar(page));
  const p0 = await page.evaluate(() => { const p = window.__app.server.payloads[0]; return { insert: p.insert.length, update: p.update.length, delete: p.delete.length, ins0: p.insert[0]?.code, del0: p.delete[0] }; });
  console.log('payload', JSON.stringify(p0));
  // 2 回目: 保存を待つ間に別のセルを直す
  await page.click('[data-testid=save]');
  await sleep(150);
  const cell = page.locator('.ssg-body-row[data-row-key="P000002"] [data-ssg-col-key="stock"]');
  await cell.click();
  await page.keyboard.type('999');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /保存しました|保存できません/.test(document.querySelector('[data-testid=message]')?.textContent ?? ''), null, { timeout: 10000 });
  await sleep(1500);
  console.log('after save:', await page.textContent('[data-testid=message]'), '|', await bar(page), '|', await page.textContent('[data-testid=summary]'));
  const check = await page.evaluate(() => {
    const server = window.__app.server.snapshot();
    const rows = window.__app.rows();
    let mismatch = [];
    for (const r of rows) { const s = server.get(r.code); if (!s) mismatch.push(['missing', r.code]); else if (JSON.stringify(s) !== JSON.stringify(r)) mismatch.push(['diff', r.code, JSON.stringify(s).slice(0, 80), JSON.stringify(r).slice(0, 80)]); }
    return { serverSize: server.size, rows: rows.length, mismatchCount: mismatch.length, mismatch: mismatch.slice(0, 3), changes: window.__app.grid().getChanges().rows.map((c) => ({ k: c.rowKey, cols: c.columnKeys, orig: c.original.stock, now: c.row.stock })) };
  });
  console.log('server vs rows', JSON.stringify(check));
  await shot(page, '09-after-save');
  console.log(logs.filter((l) => !/vite|DevTools|rangeDecorations/.test(l)).join('\n'));
  await browser.close();
})();
