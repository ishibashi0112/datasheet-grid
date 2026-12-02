// 保存を待つ間に: 既存の行のセルを直す(送っていない)・入力行で足す・既存の行を消す → 保存の後の getChanges
const { open, sleep, frames, changes, cell } = require('./lib.cjs');
(async () => {
  const base = process.argv[2];
  const { browser, page } = await open(base);
  const settle = async () => { await frames(page, 3); await sleep(150); };
  await page.evaluate(() => { window.__e3.server.delayMs = 3000; });
  // 送るもの: 行 1 の実棚数、入力行で A
  await cell(page, 1, 'countQty').click(); await page.keyboard.type('111'); await page.keyboard.press('Enter'); await settle();
  await page.getByRole('button', { name: '行を追加' }).click(); await settle();
  await page.keyboard.type('A-1'); await page.keyboard.press('Enter'); await settle();
  const sent = await changes(page);
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await sleep(50);
  // 待つ間に
  await page.evaluate(() => window.__e3.grid().scrollToRow(0)); await settle();
  await cell(page, 3, 'countQty').click(); await page.keyboard.type('333'); await page.keyboard.press('Enter'); await settle();
  await page.getByRole('button', { name: '行を追加' }).click(); await settle();
  await page.keyboard.type('B-1'); await page.keyboard.press('Enter'); await settle();
  await page.evaluate(() => window.__e3.grid().scrollToRow(0)); await settle();
  await page.locator('.ssg-body-row[data-row-index="5"] .ssg-row-checkbox').click();
  const delId = await page.evaluate(() => window.__e3.grid().getSelectedRowKeys()[0]);
  await page.getByRole('button', { name: '選んだ行を消す' }).click(); await settle();
  const during = await changes(page);
  await sleep(3500);
  const after = await changes(page);
  const serverHas = await page.evaluate((id) => !!window.__e3.server.get(id), delId);
  console.log('sent   ', JSON.stringify({ added: sent.added.map((a) => a.code), rows: sent.rows.map((r) => r.k) }));
  console.log('during ', JSON.stringify({ added: during.added.map((a) => a.code), rows: during.rows.map((r) => r.k), removed: during.removed }));
  console.log('after  ', JSON.stringify({ added: after.added.map((a) => a.code), rows: after.rows.map((r) => r.k), removed: after.removed }), 'server still has deleted row:', serverHas);
  console.log(await page.getByTestId('message').textContent());
  const a1 = await page.evaluate(() => window.__e3.rows().find((r) => r.code.toLowerCase() === 'a-1'));
  const marks = await page.evaluate(() => document.querySelectorAll('.ssg-body-cell--unsaved').length);
  console.log('A-1 code in grid:', a1 && a1.code, 'unsaved cell marks visible:', marks);
  await browser.close();
})();
