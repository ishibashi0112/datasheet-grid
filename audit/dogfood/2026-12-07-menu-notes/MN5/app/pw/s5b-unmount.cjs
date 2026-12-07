// メモの画面に打ちかけのまま表を外す: マウスで「表を隠す」/ アプリの処理で外す(タイマー)
const L = require('./lib.cjs');
(async () => {
  const q = process.argv[2] || '';
  const { browser, page, logs } = await L.setup(q);
  await page.evaluate(() => { window.__mn5server.failRate = 0; });
  const out = (k, v) => console.log(k, JSON.stringify(v));
  // A. マウスで「表を隠す」
  await L.clickCell(page, 'H-000002', 'store');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.type('マウスで隠す前に打った');
  await page.getByRole('button', { name: '表を隠す' }).click();
  await page.waitForTimeout(400);
  out('A changes', (await L.logOf(page, 'notesChange')).map((e) => [e.detail.change.type, e.detail.change.rowKey, e.detail.change.note?.text]));
  await page.getByRole('button', { name: '表を出す' }).click();
  await page.waitForTimeout(600);
  // B. アプリの処理で外す(打っている途中に 1 秒後に隠れる)
  await L.clickCell(page, 'H-000003', 'store');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  await page.keyboard.type('処理で外れる前に打った');
  await page.evaluate(() => setTimeout(() => [...document.querySelectorAll('button')].find((b) => b.textContent === '表を隠す').click(), 300));
  await page.waitForTimeout(800);
  out('B dialog', await L.noteDialog(page));
  out('B changes', (await L.logOf(page, 'notesChange')).map((e) => [e.detail.change.type, e.detail.change.rowKey, e.detail.change.note?.text]));
  await page.getByRole('button', { name: '表を出す' }).click();
  await page.waitForTimeout(600);
  // C. 比較: セルの編集中に処理で外す
  await L.clickCell(page, 'H-000003', 'staff');
  await page.keyboard.type('abc'); out('C editing', await L.activeInfo(page));
  await page.waitForTimeout(200);
  await page.evaluate(() => setTimeout(() => [...document.querySelectorAll('button')].find((b) => b.textContent === '表を隠す').click(), 200));
  await page.waitForTimeout(700);
  out('C rows', (await L.rowsInfo(page, ['H-000003'])).pick['H-000003'].row.staff, (await L.logOf(page, 'rowsChange')).length);
  console.log('LOGS\n' + logs.filter((l) => !l.startsWith('[EFFECT_WRITES_OWN_SOURCE] ') && !l.startsWith('[IMMUTABLE_UPDATE_IN_STORE] ')).join('\n'));
  await browser.close();
})();
