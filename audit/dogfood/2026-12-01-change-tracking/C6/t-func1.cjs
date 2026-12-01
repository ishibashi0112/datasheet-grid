const { launch, checkMarks, cell, mod, visibleRowKeys } = require('./lib.cjs');
(async () => {
  const url = process.argv[2] || 'http://localhost:5626/';
  const { browser, page, logs } = await launch(url);
  const log = (...a) => console.log(...a);
  // 1. 3 セルを直す
  await cell(page, 1000000, 'qty').click();
  await page.keyboard.type('99'); await page.keyboard.press('Enter');
  await cell(page, 1000002, 'staff').dblclick();
  await page.keyboard.press(`${mod}+a`); await page.keyboard.type('西村 京子'); await page.keyboard.press('Enter');
  await cell(page, 1000003, 'paid').click(); await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  log('after 3 edits', JSON.stringify(await checkMarks(page)));
  // 2. 元の値へ打ち直す
  const orig = await page.evaluate(() => window.__c6.grid.getChanges().rows.find(r => r.rowKey === 1000000).original.qty);
  await cell(page, 1000000, 'qty').click();
  await page.keyboard.type(String(orig)); await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  log('after retype original', JSON.stringify(await checkMarks(page)));
  // 3. 元に戻す / やり直す
  await page.keyboard.press(`${mod}+z`); await page.waitForTimeout(200);
  log('after undo', JSON.stringify(await checkMarks(page)));
  await page.keyboard.press(`${mod}+y`); await page.waitForTimeout(200);
  log('after redo', JSON.stringify(await checkMarks(page)));
  // 4. ホイールで少しずつスクロール、少し先で直す
  const body = page.locator('.ssg-body-cell').first();
  const box = await page.locator('[role="grid"]').boundingBox();
  await page.mouse.move(box.x + 600, box.y + 300);
  for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(16); }
  await page.waitForTimeout(300);
  let m = await checkMarks(page); log('after wheel 30', JSON.stringify(m));
  // 見えている行を 1 つ直す
  const someKey = (await visibleRowKeys(page))[5];
  await cell(page, someKey, 'note').dblclick(); await page.keyboard.type('要確認'); await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  log('edited', someKey, JSON.stringify(await checkMarks(page)));
  // 5. Ctrl+End → 末尾で直す → Ctrl+Home
  await page.keyboard.press(`${mod}+End`); await page.waitForTimeout(800);
  m = await checkMarks(page); log('ctrl+end', JSON.stringify(m));
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.type('7'); await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  log('edit at end', JSON.stringify(await checkMarks(page)));
  await page.keyboard.press(`${mod}+Home`); await page.waitForTimeout(800);
  log('ctrl+home', JSON.stringify(await checkMarks(page)));
  // 6. 横へスクロール(右端)して戻る
  await page.mouse.move(box.x + 600, box.y + 300);
  for (let i = 0; i < 20; i++) { await page.mouse.wheel(300, 0); await page.waitForTimeout(16); }
  await page.waitForTimeout(300);
  log('scroll right', JSON.stringify(await checkMarks(page)));
  for (let i = 0; i < 20; i++) { await page.mouse.wheel(-300, 0); await page.waitForTimeout(16); }
  await page.waitForTimeout(300);
  log('scroll left', JSON.stringify(await checkMarks(page)));
  await page.screenshot({ path: 'shots/func1.png' });
  log('summary chip', await page.locator('.ssg-bar-chip--unsaved').textContent().catch(() => null), await page.getByTestId('unsaved').textContent());
  log('LOGS:\n' + logs.join('\n'));
  await browser.close();
})();
