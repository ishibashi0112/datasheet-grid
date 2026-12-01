// 貼り付け・フィルハンドル・Delete・並べ替え・右クリックの取り消し・保存(dev)
const L = require('./lib.cjs');
const { launch, checkMarks, cell, mod, visibleRowKeys, installProbe, waitRowsCommit, rowsCount } = L;
(async () => {
  const url = process.argv[2] || 'http://localhost:5626/';
  const { browser, page, logs } = await launch(url);
  const log = (...a) => console.log(...a);
  await installProbe(page);
  // 1000 行 × 10 列(原価〜優先度)を貼る
  const tsv = Array.from({ length: 1000 }, (_, i) => [100 + i, 10 + i, 0, 5, 0, 3, 7, 1.5, `L-${9000 + i}`, '高'].join('\t')).join('\n');
  await page.evaluate((t) => navigator.clipboard.writeText(t), tsv);
  // 原価の列へ横スクロールしてから 1 行目の原価を押す
  await cell(page, 1000000, 'cost').scrollIntoViewIfNeeded();
  await cell(page, 1000000, 'cost').click();
  let c = await rowsCount(page);
  await page.keyboard.press(`${mod}+v`);
  log('paste 10k cells', JSON.stringify(await waitRowsCommit(page, c)));
  await page.waitForTimeout(500);
  log('marks', JSON.stringify(await checkMarks(page)));
  await page.screenshot({ path: 'shots/func2-paste.png' });
  // Delete で範囲をクリア(1 行目〜5 行目 × 原価〜送料)
  await cell(page, 1000000, 'cost').click();
  await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowDown'); await page.keyboard.press('Shift+ArrowRight'); await page.keyboard.press('Shift+ArrowRight');
  c = await rowsCount(page);
  await page.keyboard.press('Delete');
  log('delete', JSON.stringify(await waitRowsCommit(page, c)));
  log('marks after delete', JSON.stringify(await checkMarks(page)));
  // 元に戻す(Delete を戻す)
  c = await rowsCount(page);
  await page.keyboard.press(`${mod}+z`);
  await waitRowsCommit(page, c);
  log('marks after undo', JSON.stringify(await checkMarks(page)));
  // 右クリック → この行の変更を取り消す
  await cell(page, 1000001, 'tax').click({ button: 'right' });
  await page.waitForTimeout(300);
  const items = await page.locator('[role="menuitem"]').allTextContents();
  log('menu items', JSON.stringify(items));
  await page.screenshot({ path: 'shots/func2-menu.png' });
  c = await rowsCount(page);
  await page.getByRole('menuitem', { name: 'この行の変更を取り消す' }).click();
  await waitRowsCommit(page, c, 'pointerAt');
  log('marks after row revert', JSON.stringify(await checkMarks(page)));
  // 範囲を選んで右クリック → 選択範囲の変更を取り消す
  await cell(page, 1000002, 'cost').click();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Shift+ArrowDown');
  await cell(page, 1000003, 'cost').click({ button: 'right' });
  await page.waitForTimeout(300);
  log('menu items (range)', JSON.stringify(await page.locator('[role="menuitem"]').allTextContents()));
  c = await rowsCount(page);
  await page.getByRole('menuitem', { name: '選択範囲の変更を取り消す' }).click();
  await waitRowsCommit(page, c, 'pointerAt');
  log('marks after range revert', JSON.stringify(await checkMarks(page)));
  // 保存(成功させる)
  await page.evaluate(() => { window.__c6.server.failRate = 0; });
  await page.getByTestId('save').click();
  await page.waitForFunction(() => window.__c6.lastSave, null, { timeout: 30000 });
  log('save', JSON.stringify(await page.evaluate(() => window.__c6.lastSave)), await page.getByTestId('toast').textContent());
  await page.waitForTimeout(300);
  log('marks after save', JSON.stringify(await checkMarks(page)));
  log('LOGS:\n' + logs.join('\n'));
  await browser.close();
})();
