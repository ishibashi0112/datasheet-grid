// 編集・打ち直し・元に戻す・revertChanges(一部 / 全部)・保存の中身
const { open, shot, sleep } = require('./lib.cjs');
const summary = (page) => page.textContent('[data-testid=summary]');
const bar = (page) => page.evaluate(() => document.querySelector('.ssg-bar-chip--diff')?.textContent);
(async () => {
  const { browser, page, logs } = await open({ query: process.env.Q ?? '' });
  await sleep(800);
  await page.click('[data-testid=import-sample]');
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { timeout: 60000, polling: 100 });
  await sleep(500);
  console.log('0', await bar(page), '|', await summary(page));
  // 自分の控え: baseline と rows をキーで比べた期待値
  const expected = () => page.evaluate(() => {
    const keys = ['name', 'category', 'maker', 'spec', 'unit', 'price', 'cost', 'stock', 'supplier', 'updatedAt', 'status', 'code'];
    const b = new Map(window.__app.baseline().map((r) => [r.code, r]));
    const rows = window.__app.rows();
    const now = new Set(rows.map((r) => r.code));
    let cells = 0, changedRows = 0, added = 0;
    for (const r of rows) { const o = b.get(r.code); if (!o) { added++; continue; } let c = 0; for (const k of keys) if (!Object.is(o[k], r[k])) c++; if (c) { changedRows++; cells += c; } }
    const removed = [...b.keys()].filter((k) => !now.has(k)).length;
    const ch = window.__app.grid().getChanges();
    return { mine: { cells, changedRows, added, removed }, grid: { cells: ch.cellCount, rows: ch.rowCount, added: ch.addedCount, removed: ch.removedCount, addedLen: ch.added?.length, removedLen: ch.removed?.length } };
  });
  console.log('expect', JSON.stringify(await expected()));
  // P000001 の単価を押して打つ
  const cell = page.locator('.ssg-body-row[data-row-key="P000001"] [data-ssg-col-key="price"]');
  await cell.click();
  const t0 = Date.now();
  await page.keyboard.type('12345');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /5745/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 20, timeout: 10000 });
  console.log('1 edit -> recount ms', Date.now() - t0, await bar(page));
  console.log('expect', JSON.stringify(await expected()));
  console.log('cell class', await cell.getAttribute('class'));
  // 打ち直して baseline の値へ
  await cell.click();
  await page.keyboard.type('7030');
  await page.keyboard.press('Enter');
  await sleep(400);
  console.log('2 back', await bar(page), await cell.getAttribute('class'));
  // 元に戻す 2 回
  await page.keyboard.press('Control+z'); await sleep(400);
  console.log('3 undo', await bar(page));
  await page.keyboard.press('Control+z'); await sleep(400);
  console.log('4 undo', await bar(page));
  await page.keyboard.press('Control+y'); await sleep(400);
  console.log('5 redo', await bar(page));
  // P000013 の単価(取り込みで変わったセル)を baseline の値へ打ち直す
  const b13 = await page.evaluate(() => window.__app.baseline().find((r) => r.code === 'P000013'));
  const c13 = page.locator('.ssg-body-row[data-row-key="P000013"] [data-ssg-col-key="price"]');
  await c13.click();
  await page.keyboard.type(String(b13.price));
  await page.keyboard.press('Enter');
  await sleep(400);
  console.log('6 P000013 price back to', b13.price, await bar(page), await c13.getAttribute('class'));
  console.log('expect', JSON.stringify(await expected()));
  // 行 P000013〜P000020 を選んで「選んだ行を取り込み前に戻す」
  await page.locator('.ssg-body-row[data-row-key="P000013"] [data-ssg-col-key="name"]').click();
  await page.locator('.ssg-body-row[data-row-key="P000048"] [data-ssg-col-key="name"]').click({ modifiers: ['Shift'] }).catch(async () => {
    await page.evaluate(() => { const g = window.__app.grid(); g.selectRange({ start: { row: g.getViewRowIndex('P000013'), col: 1 }, end: { row: g.getViewRowIndex('P000048'), col: 1 } }); });
  });
  await sleep(300);
  const sel = await page.evaluate(() => window.__app.grid().getSelectedRows().map((r) => r.code));
  console.log('selected rows', sel.length, sel[0], sel[sel.length - 1]);
  let t1 = Date.now();
  await page.getByText('選んだ行を取り込み前に戻す').click();
  await sleep(300);
  console.log('7 partial revert ms~', Date.now() - t1, await bar(page));
  console.log('expect', JSON.stringify(await expected()));
  await page.locator('.ssg-body-row[data-row-key="P000013"] [data-ssg-col-key="name"]').click(); // グリッドへフォーカスを戻す
  await page.keyboard.press('Control+z'); await sleep(500);
  console.log('8 undo partial', await bar(page));
  // すべて戻す
  t1 = Date.now();
  await page.getByText('すべて取り込み前に戻す').click();
  await page.waitForFunction(() => /追加 0 行・削除 0 行・変更 0 セル/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 20, timeout: 30000 });
  console.log('9 revert all ms', Date.now() - t1, await bar(page));
  const same = await page.evaluate(() => {
    const a = window.__app.rows(), b = window.__app.baseline();
    if (a.length !== b.length) return 'len ' + a.length + ' vs ' + b.length;
    let diffOrder = 0, diffVal = 0;
    for (let i = 0; i < a.length; i++) { if (a[i].code !== b[i].code) diffOrder++; else if (JSON.stringify(a[i]) !== JSON.stringify(b[i])) diffVal++; }
    return { diffOrder, diffVal, firstMismatch: a.findIndex((r, i) => r.code !== b[i].code) };
  });
  console.log('rows == baseline?', JSON.stringify(same));
  await page.locator('.ssg-body-row[data-row-key="P000003"] [data-ssg-col-key="name"]').click();
  t1 = Date.now();
  await page.keyboard.press('Control+z');
  await page.waitForFunction(() => /追加 4/.test(document.querySelector('.ssg-bar-chip--diff')?.textContent ?? ''), null, { polling: 20, timeout: 30000 });
  console.log('10 undo revert-all ms', Date.now() - t1, await bar(page));
  console.log('expect', JSON.stringify(await expected()));
  console.log(logs.filter((l) => !/vite|DevTools|rangeDecorations/.test(l)).join('\n'));
  await browser.close();
})();
