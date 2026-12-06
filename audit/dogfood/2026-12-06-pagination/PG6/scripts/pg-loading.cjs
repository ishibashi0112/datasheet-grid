// 読み込み中(行あり)に何が止まるか
const P = require('./pglib.cjs');

(async () => {
  const { browser, page, msgs } = await P.open(5686, 'orders', { query: 'delay=1500&bar=default&saveDelay=300' });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
  await page.waitForTimeout(400);
  const H = (fn, a) => page.evaluate(fn, a);
  // 先に 1 つ直しておく(元に戻すの対象)
  await P.clickCell(page, 1, 'memo');
  await page.keyboard.press('Enter');
  await page.keyboard.type('before');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  // 読み込みを長くする: 擬似サーバーの遅延を書き換える
  await H(() => { /* fakeServer の config は module の中なので URL で */ });
  const res = {};
  const startLoading = async () => {
    // 再読み込み(遅延 300ms では短いので、loadFail を使わずに URL の delay を変えた別ページは使わない)
    await page.getByRole('button', { name: '再読み込み' }).click();
    await page.waitForTimeout(30);
  };
  const isLoading = () => H(() => document.querySelector('.ssg-root').classList.contains('ssg-root--loading'));
  const rowsChanged = async () => (await P.takeLog(page)).filter((l) => l.name === 'onRowsChange').length;
  await P.takeLog(page);

  const tries = {
    typeEdit: async () => { await P.clickCell(page, 3, 'memo'); await page.keyboard.type('x'); await page.keyboard.press('Enter'); },
    f2Edit: async () => { await P.clickCell(page, 3, 'memo'); await page.keyboard.press('F2'); },
    dblEdit: async () => { await P.clickCell(page, 3, 'memo', { dbl: true }); },
    del: async () => { await P.clickCell(page, 3, 'customer'); await page.keyboard.press('Delete'); },
    paste: async () => { await H(() => navigator.clipboard.writeText('zzz')); await P.clickCell(page, 3, 'memo'); await page.keyboard.press('Control+v'); },
    cut: async () => { await P.clickCell(page, 2, 'customer'); await page.keyboard.press('Control+x'); await P.clickCell(page, 4, 'memo'); await page.keyboard.press('Control+v'); },
    ctrlD: async () => { await P.clickCell(page, 2, 'customer'); await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Control+d'); },
    ctrlEnter: async () => { await P.clickCell(page, 2, 'memo'); await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('F2'); await page.keyboard.type('q'); await page.keyboard.press('Control+Enter'); },
    ctrlSemicolon: async () => { await P.clickCell(page, 3, 'orderDate'); await page.keyboard.press('Control+;'); },
    undo: async () => { await P.clickCell(page, 3, 'memo'); await page.keyboard.press('Control+z'); },
    newRowType: async () => { await H(() => window.__h.orders.focusNewRow()); await page.keyboard.press('ArrowRight'); await page.keyboard.type('n'); await page.keyboard.press('Enter'); },
    revertChanges: async () => { await H(() => window.__h.orders.revertChanges()); },
    setCellValues: async () => { const r = await H(() => window.__h.orders.setCellValues([{ rowKey: 'o4', columnKey: 'memo', value: 'api' }])); res.setCellValuesResult = r; },
    replaceNext: async () => { await H(() => window.__h.orders.openFind({ query: '丸井工業', replace: true })); await page.waitForTimeout(200); res.replaceDuring = await H(() => window.__h.orders.replaceNext('丸井')); },
  };
  for (const [name, fn] of Object.entries(tries)) {
    // 毎回、読み込みを始めてすぐ操作する(擬似サーバーは 300ms)
    await startLoading();
    const l0 = await isLoading();
    await fn();
    const l1 = await isLoading();
    await page.waitForTimeout(50);
    const n = await rowsChanged();
    const editor = await page.locator('.ssg-cell-editor').count();
    res[name] = { loadingAtStart: l0, loadingAtEnd: l1, onRowsChange: n, editorOpen: editor };
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.querySelector('.ssg-root').classList.contains('ssg-root--loading'));
    await page.waitForTimeout(150);
    await H(() => window.__h.orders.closeFind());
    await P.takeLog(page);
  }
  console.log(JSON.stringify(res, null, 1));
  console.log(msgs);
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
