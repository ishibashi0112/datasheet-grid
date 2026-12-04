const { launch, checkDecorations, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch();
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('on'); });
  await sleep(300);
  const cell = (rk, ck) => page.locator(`.ssg-body-row[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`).first();
  const chk = async (name) => { await sleep(500); const c = await checkDecorations(page); console.log(`== ${name}: cells=${c.checkedCells} frames=${c.checkedFrames}`, c.problems.slice(0, 5)); };
  // 1) 状態を「要承認」に変える(select エディタ)→ 要承認の枠が増える
  const before = await page.evaluate(() => document.querySelectorAll('[data-ssg-range-decoration="approval"]').length);
  let b = await cell('S10-5110', 'status').boundingBox();
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
  await sleep(400);
  const opts = await page.getByRole('option').allTextContents();
  console.log('select options', opts.join(','));
  await page.getByRole('option', { name: '要承認' }).click();
  await sleep(500);
  const after = await page.evaluate(() => document.querySelectorAll('[data-ssg-range-decoration="approval"]').length);
  console.log('approval frames', before, '->', after, 'status', await page.evaluate(() => window.__app.rows()[1].status));
  await chk('status-changed');
  await page.screenshot({ path: 'shots/misc-01-status.png' });
  // 2) 2Q で並べ替えた後、確認中の中の値を直して行が動く → 枠が付いていく
  b = await page.locator('.ssg-header-cell[data-ssg-col-key="q2"]').boundingBox();
  await page.keyboard.down('Shift'); await page.mouse.click(b.x + b.width - 18, b.y + b.height / 2); await page.keyboard.up('Shift');
  await sleep(500);
  await chk('sorted-asc');
  // S10-5180 の 2Q(362)は上の方。99999 にすると一番下へ
  await page.locator('.ssg-scroll-container').evaluate((s) => (s.scrollTop = 0));
  await sleep(300);
  const pos0 = await page.evaluate(() => window.__app.grid().getViewRowIndex('S10-5180'));
  b = await cell('S10-5180', 'q2').boundingBox();
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
  await sleep(200);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('9000');
  await page.keyboard.press('Enter');
  await sleep(700);
  const pos1 = await page.evaluate(() => window.__app.grid().getViewRowIndex('S10-5180'));
  console.log('S10-5180 view index', pos0, '->', pos1);
  await chk('after-edit-moves-row');
  await page.screenshot({ path: 'shots/misc-02-sorted-edit.png' });
  // 3) コピー(枠の中の範囲)
  await page.keyboard.down('Shift'); await page.mouse.click((await page.locator('.ssg-header-cell[data-ssg-col-key="q2"]').boundingBox()).x + 90, 200); await page.keyboard.up('Shift');
  await page.keyboard.down('Shift'); await page.mouse.click((await page.locator('.ssg-header-cell[data-ssg-col-key="q2"]').boundingBox()).x + 90, 200); await page.keyboard.up('Shift');
  await sleep(400);
  console.log('sort now', JSON.stringify(await page.evaluate(() => window.__app.grid().getState().sort)));
  await page.locator('.ssg-scroll-container').evaluate((s) => (s.scrollTop = 0));
  await sleep(300);
  const a1 = await cell('S10-5130', 'q2').boundingBox();
  const a2 = await cell('S10-5140', 'q3').boundingBox();
  await page.mouse.click(a1.x + 30, a1.y + 18);
  await page.keyboard.down('Shift'); await page.mouse.click(a2.x + 30, a2.y + 18); await page.keyboard.up('Shift');
  await page.keyboard.press('Control+c');
  await sleep(300);
  console.log('clipboard', JSON.stringify(await page.evaluate(() => navigator.clipboard.readText())));
  // 4) 右クリック → 変更を取り消す(枠の中の未保存のセル)
  const e1 = await cell('S10-5180', 'q2').boundingBox();
  await page.mouse.click(e1.x + 30, e1.y + 18, { button: 'right' });
  await sleep(400);
  const items = await page.getByRole('menuitem').allTextContents();
  console.log('context menu', items.join(' / '));
  if (items.length) { await page.getByRole('menuitem').first().click(); await sleep(300); }
  console.log('after revert cell', await page.evaluate(() => window.__app.rows().find((r) => r.code === 'S10-5180').q2));
  // 5) グループを閉じたときの枠(確認中は 2Q / 3Q。上期を閉じると 2Q が隠れる)
  await page.locator('.ssg-col-group-toggle').first().click();
  await chk('h1-closed');
  await page.screenshot({ path: 'shots/misc-03-h1-closed.png' });
  await page.locator('.ssg-col-group-toggle').first().click();
  await sleep(300);
  // 6) 列フィルター(部門 = 営業部 以外)で確認中の行が消える
  await page.evaluate(() => window.__app.grid().applyState({ filters: { dept: { kind: 'set', values: ['開発部'] } } }));
  await sleep(500);
  const st = await page.evaluate(() => window.__app.grid().getState().filters);
  console.log('filters', JSON.stringify(st));
  const visibleReview = await page.evaluate(() => document.querySelectorAll('[data-ssg-range-decoration="review"]').length);
  console.log('review frames while filtered', visibleReview);
  await chk('filtered-dev');
  console.log(logs.join('\n'));
  await browser.close();
})();
