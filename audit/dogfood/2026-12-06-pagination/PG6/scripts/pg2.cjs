// 受注: 3 ページ目での編集・貼り付け・Delete・フィル・Ctrl+D・元に戻す・Ctrl+A・Ctrl+End
const P = require('./pglib.cjs');

(async () => {
  const bar = process.argv[2] || 'default';
  const { browser, page, msgs } = await P.open(5686, 'orders', { query: `delay=300&bar=${bar}` });
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForFunction(() => window.__log?.some((l) => l.name === 'loaded'));
  await page.waitForTimeout(400);
  const res = {};
  const g = async (i, key) => {
    const info = await P.pageInfo(page);
    return P.cellSel(i - info.firstRow, key);
  };
  const click = async (i, key, opts) => {
    const info = await P.pageInfo(page);
    const sel = P.cellSel(i - info.firstRow, key);
    const box = await page.locator(sel).first().boundingBox().catch(() => null);
    const sc = await page.locator('.ssg-scroll-container').first().boundingBox();
    if (!box || box.y < sc.y + 60 || box.y + box.height > sc.y + sc.height - 50) {
      await page.evaluate((i) => window.__h.orders.scrollToRow(i, { align: 'center' }), i);
      await page.waitForTimeout(300);
    }
    return P.clickCell(page, i - info.firstRow, key, opts);
  };
  const text = async (i, key) => page.locator(await g(i, key)).first().textContent();
  const log = async () => (await P.takeLog(page)).filter((l) => l.name !== 'canEditCell');
  const canEdit = async () => (await P.takeLog(page)).filter((l) => l.name === 'canEditCell').map((l) => l.data.rowIndex);

  await page.evaluate(() => window.__h.orders.setPage(2));
  await page.waitForTimeout(300);
  await P.takeLog(page);

  // 1. 打って直す(行 101 = J-00102 は「受付」)
  await click(101, 'customer');
  await page.keyboard.press('F2');
  await page.keyboard.press('Control+a');
  await page.keyboard.type('三ページ商事');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  res.edit = { changes: await P.changes(page), active: await page.evaluate(() => window.__h.orders.getActiveCell()), info: await P.pageInfo(page) };
  res.canEditRowIndexes = [...new Set(await canEdit())].slice(0, 10);

  // 2. コピーと貼り付け(行 102〜103 の数量と単価 → 行 105)
  await click(102, 'qty');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(200);
  res.clip = await page.evaluate(() => navigator.clipboard.readText());
  await click(105, 'qty');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(300);
  res.paste = await P.changes(page);

  // 3. ページの端をはみ出す貼り付け(4 行のブロックを行 148 に)
  await page.evaluate(() => navigator.clipboard.writeText('1\n2\n3\n4'));
  await click(148, 'qty');
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(300);
  res.pasteOverflow = { changes: await P.changes(page), info: await P.pageInfo(page), q148: await text(148, 'qty'), q149: await text(149, 'qty') };
  res.pasteOverflowLog = await log();

  // 4. Delete(行 110〜111 のメモと顧客)
  await click(110, 'customer');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(300);
  res.del = await P.changes(page);

  // 5. Ctrl+D をページの末尾に(行 147〜149 のメモ)— 先に 147 に書く
  await click(147, 'memo');
  await page.keyboard.press('Enter');
  await page.keyboard.type('ABC');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  await click(147, 'memo');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown');
  await page.keyboard.press('Shift+ArrowDown'); // ページの外へは広がらないはず
  res.selAfterShiftDown = await page.evaluate(() => window.__h.orders.getSelection());
  await page.keyboard.press('Control+d');
  await page.waitForTimeout(300);
  res.ctrlD = { changes: await P.changes(page), memo: [await text(147, 'memo'), await text(148, 'memo'), await text(149, 'memo')] };

  // 6. フィルハンドル(行 140 の単価から下へ、ページの外までドラッグ)
  await click(140, 'price');
  await page.waitForTimeout(150);
  const fh = await page.locator('.ssg-fill-handle').boundingBox();
  // 表の下の端より下まで引く
  const gridBox = await page.locator('.ssg-scroll-container').first().boundingBox();
  await page.mouse.move(fh.x + 4, fh.y + 4);
  await page.mouse.down();
  await page.mouse.move(fh.x + 4, fh.y + 30, { steps: 4 });
  await page.mouse.move(fh.x + 4, gridBox.y + gridBox.height + 40, { steps: 10 });
  await page.waitForTimeout(1500); // 自動スクロール
  await page.mouse.up();
  await page.waitForTimeout(500);
  res.fill = { changes: await P.changes(page), info: await P.pageInfo(page) };
  res.fillLog = await log();

  // 7. Ctrl+A と Ctrl+C
  await click(120, 'customer');
  await page.keyboard.press('Control+a');
  res.selAll = await page.evaluate(() => window.__h.orders.getSelection());
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(200);
  const all = await page.evaluate(() => navigator.clipboard.readText());
  res.copyAll = { lines: all.split('\n').length, first: all.split('\n')[0].slice(0, 40), last: all.split('\n').slice(-1)[0].slice(0, 40) };

  // 8. Ctrl+End / Ctrl+Home
  await click(120, 'customer');
  await page.keyboard.press('Control+End');
  await page.waitForTimeout(200);
  res.ctrlEnd = await page.evaluate(() => window.__h.orders.getActiveCell());
  await page.keyboard.press('Control+Home');
  await page.waitForTimeout(200);
  res.ctrlHome = await page.evaluate(() => window.__h.orders.getActiveCell());
  await page.keyboard.press('PageDown');
  await page.keyboard.press('PageDown');
  await page.keyboard.press('PageDown');
  await page.waitForTimeout(200);
  res.pageDown3 = { a: await page.evaluate(() => window.__h.orders.getActiveCell()), info: await P.pageInfo(page) };

  // 9. 1 ページ目へ替えて元に戻す
  await P.clickPager(page, 'ページ 1');
  await page.waitForTimeout(200);
  await click(5, 'customer');
  res.beforeUndo = await P.changes(page);
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('Control+z');
    await page.waitForTimeout(300);
  }
  res.undo = { changes: await P.changes(page), info: await P.pageInfo(page), active: await page.evaluate(() => window.__h.orders.getActiveCell()) };
  res.undoLog = await log();
  await page.keyboard.press('Control+y');
  await page.waitForTimeout(300);
  res.redo = { changes: await P.changes(page), info: await P.pageInfo(page) };

  console.log(JSON.stringify(res, null, 1));
  await page.screenshot({ path: `../shots/pg2-${bar}.png` });
  console.log(msgs);
  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
