// 受注 3 ページ目: Ctrl+D をページの先頭で・列の選択と Delete・Ctrl+Space・書式つきのコピー・Ctrl+Enter
const P = require('./pglib.cjs');

(async () => {
  const { browser, page, msgs } = await P.open(5686, 'orders', { query: 'delay=300&bar=default' });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
  await page.waitForTimeout(400);
  const H = (fn, a) => page.evaluate(fn, a);
  const res = {};
  await H(() => window.__h.orders.setPage(2));
  await page.waitForTimeout(300);
  await P.takeLog(page);

  // 1. ページの先頭(行 100)で Ctrl+D(1 セル = 上のセルを写す)
  const above = await H(() => window.__h.orders.exportCsv({ scope: 'view' }).split('\n')[100]);
  await P.clickCell(page, 0, 'customer');
  await page.keyboard.press('Control+d');
  await page.waitForTimeout(300);
  res.ctrlDTop = { row99csv: above.slice(0, 30), cell: await P.cellText(page, 0, 'customer'), changes: await P.changes(page) };

  // 2. Ctrl+Enter(範囲の一括入力)
  await P.clickCell(page, 1, 'memo');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('F2');
  await page.keyboard.type('bulk');
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(300);
  res.ctrlEnter = await P.changes(page);

  // 3. Ctrl+Space(列の選択)→ 範囲
  await P.clickCell(page, 5, 'memo');
  await page.keyboard.press('Control+Space');
  await page.waitForTimeout(200);
  res.ctrlSpaceSel = await H(() => window.__h.orders.getSelection());
  await page.keyboard.press('Escape');

  // 4. 見出しを押して列を選ぶ → Delete
  const before = (await P.changes(page)).rowCount;
  const hdr = page.getByRole('columnheader', { name: /^メモ/ }).first();
  const hb = await hdr.boundingBox();
  await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.waitForTimeout(200);
  res.headerSel = await H(() => window.__h.orders.getSelection());
  await page.keyboard.press('Delete');
  await page.waitForTimeout(400);
  const ch = await P.changes(page);
  res.headerDelete = { before, after: ch.rowCount, sample: ch.rows.slice(0, 3).concat(ch.rows.slice(-3)) };
  await page.keyboard.press('Control+z');
  await page.waitForTimeout(400);

  // 5. 見出しで列を選んでコピー
  await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2);
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  const t = await H(() => navigator.clipboard.readText());
  res.headerCopy = { lines: t.split('\n').length };

  // 6. 書式つきのコピー(rich)
  await P.clickCell(page, 0, 'customer');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  res.rich = await H(async () => {
    const items = await navigator.clipboard.read();
    const out = {};
    for (const it of items) for (const type of it.types) out[type] = (await (await it.getType(type)).text()).slice(0, 400);
    return out;
  });

  // 7. Shift+Space(行の選択)→ Delete
  await P.clickCell(page, 7, 'memo');
  await page.keyboard.press('Shift+Space');
  res.shiftSpace = await H(() => window.__h.orders.getSelection());
  // 8. 角(全体の選択)を押す
  const corner = page.locator('.ssg-corner-cell').first();
  await corner.click();
  await page.waitForTimeout(200);
  res.cornerSel = await H(() => window.__h.orders.getSelection());
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(300);
  res.cornerCopyLines = (await H(() => navigator.clipboard.readText())).split('\n').length;
  // 行選択(チェックボックスが無いので getSelectedRows)
  console.log(JSON.stringify(res, null, 1));
  console.log(msgs);
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
