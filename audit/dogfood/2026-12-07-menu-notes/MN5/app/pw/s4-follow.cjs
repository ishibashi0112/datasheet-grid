// 保存の失敗で戻る・戻る間にもう一度書く / メモが並べ替え・絞り込み・列の入れ替え・行の削除についていく
const L = require('./lib.cjs');
(async () => {
  const q = process.argv[2] || '';
  const tag = q.replace(/\W/g, '') || 'signal';
  const { browser, page, logs } = await L.setup(q);
  await page.evaluate(() => { window.__mn5server.failRate = 0; });
  const out = (k, v) => console.log(k, JSON.stringify(v));
  const writeNote = async (rowKey, colKey, text, how = 'menu') => {
    if (how === 'menu') {
      await L.rightClickCell(page, rowKey, colKey);
      const items = await L.menuItems(page);
      await L.chooseMenu(page, items.some((i) => i.startsWith('メモを編集')) ? 'メモを編集' : 'メモを追加');
    } else {
      await L.clickCell(page, rowKey, colKey);
      await page.keyboard.press('Shift+F2');
    }
    await page.waitForTimeout(200);
    await page.keyboard.press('Control+A');
    await page.keyboard.type(text);
    await page.keyboard.press('Control+Enter');
    await page.waitForTimeout(150);
  };
  const noteFor = async (rowKey, colKey) => (await L.notes(page)).find((n) => n.rowKey === rowKey && n.columnKey === colKey)?.text ?? null;
  // 1. 失敗で戻る
  await page.evaluate(() => { window.__mn5server.failNext = true; });
  await writeNote('H-000004', 'content', '失敗するメモ');
  out('1 right after', await noteFor('H-000004', 'content'));
  await page.waitForTimeout(1200);
  out('1 after failure', await noteFor('H-000004', 'content'));
  out('1 toasts', await page.evaluate(() => window.__mn5.toasts().map((t) => t.text)));
  out('1 marks', await L.checkMarks(page));
  // 2. 失敗する保存(遅い)の間にもう一度書く
  await page.evaluate(() => { window.__mn5server.failNext = true; window.__mn5server.nextDelay = 1500; });
  await writeNote('H-000004', 'content', 'v1(失敗する)');
  await writeNote('H-000004', 'content', 'v2(後から書いた)', 'key');
  out('2 before failure', await noteFor('H-000004', 'content'));
  await page.waitForTimeout(2000);
  out('2 after failure', await noteFor('H-000004', 'content'));
  out('2 log', (await L.logOf(page, '')).filter((e) => e.kind === 'notesChange' || e.kind === 'noteSaveFailed').slice(-3).map((e) => [e.kind, e.detail.change.type, e.detail.change.note?.text ?? null, e.detail.change.previous?.text ?? null]));
  // 3. 並べ替え(メニュー)でついていく
  await writeNote('H-000009', 'content', '並べ替えのテスト');
  await writeNote('H-000009', 'staff', '担当のメモ');
  await L.rightClickCell(page, 'H-000009', 'content');
  await L.chooseMenu(page, '昇順で並び替え');
  await page.waitForTimeout(400);
  out('3 sort state', (await L.state(page)).sort);
  const vr = await page.evaluate(() => window.__mn5.grid.getViewRowIndex('H-000009'));
  out('3 H-000009 view row', vr);
  await page.evaluate((vr) => window.__mn5.grid.scrollToRow(vr, { align: 'center' }), vr);
  await page.waitForTimeout(400);
  out('3 marks after sort', await L.checkMarks(page));
  await page.screenshot({ path: `/tmp/dogfood-mn/MN5/shots/s4-sorted-${tag}.png` });
  // 4. 「値」で絞り込む
  await L.rightClickCell(page, 'H-000009', 'store');
  const filterItem = (await L.menuItems(page)).find((i) => i.includes('で絞り込む'));
  out('4 filter item', filterItem);
  await L.chooseMenu(page, 'で絞り込む');
  await page.waitForTimeout(400);
  out('4 filters', (await L.state(page)).filters ?? (await L.state(page)).columnFilters);
  out('4 counts', await page.evaluate(() => window.__mn5.grid.getRowCounts()));
  out('4 chips', await page.evaluate(() => [...document.querySelectorAll('.ssg-bar-chip')].map((c) => c.textContent)));
  out('4 marks', await L.checkMarks(page));
  await page.screenshot({ path: `/tmp/dogfood-mn/MN5/shots/s4-filtered-${tag}.png` });
  // 列フィルターの画面を開いて条件を見る
  const header = page.locator('[role="columnheader"]', { hasText: '店舗' }).first();
  const hb = await header.boundingBox();
  await page.mouse.click(hb.x + 20, hb.y + hb.height / 2, { button: 'right' });
  await page.waitForTimeout(400);
  out('4 column menu', await page.evaluate(() => [...document.querySelectorAll('.ssg-menu-panel [role^="menuitem"]')].map((e) => e.textContent)));
  const filterEntry = page.locator('.ssg-menu-panel [role^="menuitem"]', { hasText: 'フィルター' }).first();
  if (await filterEntry.count()) { await filterEntry.click(); await page.waitForTimeout(600); }
  await page.screenshot({ path: `/tmp/dogfood-mn/MN5/shots/s4-filterpopover-${tag}.png` });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  // 絞り込みを外す(状態を戻す)
  await page.evaluate(() => window.__mn5.grid.applyState({ filters: { globalText: '', columnFilters: {} } }));
  await page.waitForTimeout(300);
  out('4 counts after clear', await page.evaluate(() => window.__mn5.grid.getRowCounts()));
  // 並べ替えをもう一度で外す
  await page.evaluate(() => window.__mn5.grid.scrollToTop());
  await page.waitForTimeout(300);
  const firstKey = await page.evaluate(() => window.__mn5.grid.getRowKey(0));
  await L.rightClickCell(page, firstKey, 'content');
  await L.chooseMenu(page, '昇順で並び替え');
  await page.waitForTimeout(300);
  out('4 sort after second asc', (await L.state(page)).sort);
  // 5. 列の入れ替え(内容 を 店舗 の前へドラッグ)
  const grip = page.locator('[role="columnheader"]', { hasText: '内容' }).first().locator('.ssg-header-grip');
  const gb = await grip.boundingBox();
  const target = await page.locator('[role="columnheader"]', { hasText: '店舗' }).first().boundingBox();
  out('5 grip', gb);
  if (gb) {
    const hdr = await page.locator('[role="columnheader"]', { hasText: '内容' }).first().boundingBox();
    await page.mouse.move(hdr.x + hdr.width / 2, hdr.y + hdr.height / 2, { steps: 3 });
    await page.waitForTimeout(200);
    const gb2 = await grip.boundingBox();
    await page.mouse.move(gb2.x + gb2.width / 2, gb2.y + gb2.height / 2, { steps: 3 });
    await page.mouse.down();
    for (let x = gb2.x; x > target.x + 10; x -= 25) { await page.mouse.move(x, gb2.y + gb2.height / 2); await page.waitForTimeout(16); }
    await page.mouse.move(target.x + 10, gb2.y + gb2.height / 2);
    await page.waitForTimeout(300);
    await page.mouse.up();
    await page.waitForTimeout(600);
  }
  out('5 columns', (await L.logOf(page, 'columnsChange')).slice(-1).map((e) => e.detail.slice(0, 5)));
  out('5 marks', await L.checkMarks(page));
  await page.screenshot({ path: `/tmp/dogfood-mn/MN5/shots/s4-reordered-${tag}.png` });
  // 入れ替えた後にメモを書く(列のキーが合っているか)
  await writeNote('H-000003', 'content', '入れ替えた後の内容のメモ');
  out('5 notes for H-000003', (await L.notes(page)).filter((n) => n.rowKey === 'H-000003'));
  out('5 dialog label check (last)', (await L.logOf(page, 'notesChange')).slice(-1).map((e) => e.detail.change.columnKey));
  // 6. メモのある行を消して戻す
  await L.rightClickCell(page, 'H-000009', 'staff');
  await L.chooseMenu(page, '行を削除');
  await page.waitForTimeout(300);
  out('6 deleted?', (await L.rowsInfo(page, ['H-000009'])).pick['H-000009']);
  out('6 notes keep', (await L.notes(page)).filter((n) => n.rowKey === 'H-000009').length);
  out('6 marks', await L.checkMarks(page));
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(400);
  out('6 back', (await L.rowsInfo(page, ['H-000009'])).pick['H-000009']?.index);
  out('6 marks after undo', await L.checkMarks(page));
  console.log('LOGS\n' + logs.filter((l) => !l.startsWith('[EFFECT') && !l.includes('[EFFECT_WRITES') && !l.startsWith('[IMMUTABLE')).join('\n'));
  await browser.close();
})();
