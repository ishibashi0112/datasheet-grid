const { open, clickCell, sleep, listState, rows, changeCount, ime, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  // allowFreeText を打ったまま「行を追加」
  await clickCell(page, 19, 'staff');
  await ime(page, 'すずき', '鈴木');
  await sleep(100);
  await page.locator('[data-testid="add-row"]').click();
  await sleep(300);
  let r = await rows(page);
  console.log('len', r.length, 'row19 staff', JSON.stringify(r[19].staff), 'focus', await page.evaluate(() => document.activeElement.tagName + ' ' + document.activeElement.textContent.slice(0, 10)));
  // 検索の列を打ったまま「行を追加」
  await clickCell(page, 19, 'customer');
  await page.keyboard.type('C-0003');
  await page.locator('[data-testid="add-row"]').click();
  await sleep(300);
  r = await rows(page);
  console.log('len', r.length, 'row19 customer', JSON.stringify(r[19].customer));
  // 新しい行へスクロールして handle.startEditing で検索の列を開く
  const ok = await page.evaluate(() => window.__s1.handle().startEditing(21, 0));
  await sleep(400);
  console.log('startEditing(21,0)', ok, JSON.stringify(await listState(page)).slice(0, 150));
  await shot(page, '31-startEditing-new-row');
  await page.keyboard.type('C-0042');
  await page.keyboard.press('Enter');
  await sleep(200);
  r = await rows(page);
  console.log('row21', JSON.stringify(r[21]));
  // 元に戻すが効くか(行を追加で setRows した後)
  await page.keyboard.press('Control+z');
  await sleep(200);
  r = await rows(page);
  console.log('after undo row21 customer', r[21].customer, 'row19 staff', r[19].staff);
  console.log(logs.join('\n'));
  await browser.close();
})();
