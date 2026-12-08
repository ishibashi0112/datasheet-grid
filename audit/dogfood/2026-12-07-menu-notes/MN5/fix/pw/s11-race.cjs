// メモの画面を開いている間に外から行やメモが変わる
const L = require('./lib.cjs');
(async () => {
  const q = process.argv[2] || '';
  const { browser, page, logs } = await L.setup(q);
  await page.evaluate(() => { window.__mn5server.failRate = 0; });
  const out = (k, v) => console.log(k, JSON.stringify(v));
  const last = async () => (await L.logOf(page, 'notesChange')).slice(-1).map((e) => ({ change: [e.detail.change.type, e.detail.change.rowKey, e.detail.change.columnKey, e.detail.change.note?.text], next: e.detail.next.map((n) => `${n.rowKey}/${n.columnKey}:${n.text.slice(0, 12)}`) }))[0];
  // A. 開いている間に、ほかの人のメモが届く(cellNotes が新しい配列に)
  await L.rightClickCell(page, 'H-000006', 'staff');
  await L.chooseMenu(page, 'メモを追加');
  await page.keyboard.type('A の本文');
  await page.evaluate(() => window.__mn5.setNotesFromServer([...window.__mn5.getNotes(), { rowKey: 'H-000007', columnKey: 'staff', text: 'ほかの人のメモ' }]));
  await page.waitForTimeout(200);
  out('A dialog still open', !!(await L.noteDialog(page)));
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(200);
  out('A', await last());
  out('A marks', await L.checkMarks(page));
  // B. 開いている間に、同じセルのメモがほかの人に直される
  await L.clickCell(page, 'H-000006', 'staff');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(200);
  await page.keyboard.press('End');
  await page.keyboard.type(' 追記');
  await page.evaluate(() => window.__mn5.setNotesFromServer(window.__mn5.getNotes().map((n) => (n.rowKey === 'H-000006' && n.columnKey === 'staff' ? { ...n, text: 'ほかの人が直した' } : n))));
  await page.waitForTimeout(200);
  out('B dialog value after remote edit', (await L.noteDialog(page))?.value);
  await page.keyboard.press('Control+Enter');
  await page.waitForTimeout(200);
  out('B', await last());
  // C. 開いている間に、その行がほかの人に消される
  await L.rightClickCell(page, 'H-000008', 'content');
  await L.chooseMenu(page, 'メモを追加');
  await page.keyboard.type('C 消える行のメモ');
  await page.evaluate(() => window.__mn5.removeRowFromServer('H-000008'));
  await page.waitForTimeout(300);
  out('C dialog after row removed', await L.noteDialog(page));
  if (await L.noteDialog(page)) { await page.keyboard.press('Control+Enter'); await page.waitForTimeout(200); }
  out('C', await last());
  out('C marks', await L.checkMarks(page));
  // D. 開いている間に、行の並びが変わる(外から逆順)
  await L.rightClickCell(page, 'H-000004', 'content');
  await L.chooseMenu(page, 'メモを追加');
  await page.keyboard.type('D 並びが変わる');
  await page.evaluate(() => window.__mn5.reverseRowsFromServer());
  await page.waitForTimeout(300);
  const dD = await L.noteDialog(page);
  out('D dialog after reorder', dD && { label: dD.label, rect: dD.rect, value: dD.value });
  if (dD) { await page.keyboard.press('Control+Enter'); await page.waitForTimeout(200); }
  out('D', await last());
  out('D marks', await L.checkMarks(page));
  await page.screenshot({ path: '/tmp/dogfood-mn/MN5/shots/s11-reordered.png' });
  console.log('LOGS', logs.filter((l) => /^\[(warning|error)\]|pageerror/.test(l)).map((l) => l.slice(0, 200)).join('\n'));
  await browser.close();
})();
