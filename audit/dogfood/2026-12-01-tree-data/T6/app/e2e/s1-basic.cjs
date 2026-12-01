// 1. 最初の木・スクロール・全部開く / 閉じる・開閉の状態
const { launch, checkTree, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await launch();
  await checkTree(page, '最初(defaultOpenDepth 2)');
  const st = await page.evaluate(() => {
    const s = window.__grid.getState();
    return { closed: (s.closedTreeRows ?? []).length, keys: Object.keys(s), sample: (s.closedTreeRows ?? []).slice(0, 3) };
  });
  console.log('getState:', JSON.stringify(st));
  const expClosed = await page.evaluate(() => {
    const rows = window.__rows;
    const hasKids = new Set(rows.map((r) => r.managerId).filter(Boolean));
    return rows.filter((r) => hasKids.has(r.id) && ['部長', '課長', '係長'].includes(r.title)).length;
  });
  console.log('期待の閉じた親(部長+課長+係長):', expClosed);

  // 全部開く
  await page.getByRole('button', { name: '全部開く' }).click();
  await page.waitForTimeout(400);
  await checkTree(page, '全部開く');
  console.log('全部開く後の closedTreeRows:', await page.evaluate(() => (window.__grid.getState().closedTreeRows ?? []).length));
  // 少しずつスクロール
  const box = await page.locator('[role="treegrid"]').boundingBox();
  await page.mouse.move(box.x + 400, box.y + 300);
  for (let i = 0; i < 5; i++) {
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(300);
  await checkTree(page, 'スクロール 3000px');
  // 大きく
  await page.evaluate(() => window.__grid.setScrollPosition({ top: 90000 }));
  await page.waitForTimeout(400);
  await checkTree(page, 'スクロール 90000px');
  await shot(page, 's1-scrolled');
  // Ctrl+End
  await page.locator('.ssg-body-row[data-pane="center"] [data-ssg-col-key="employeeNo"]').first().click();
  await page.keyboard.press('Control+End');
  await page.waitForTimeout(500);
  await checkTree(page, 'Ctrl+End');
  console.log('Ctrl+End のアクティブセル:', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())));
  await shot(page, 's1-ctrl-end');
  await page.keyboard.press('Control+Home');
  await page.waitForTimeout(300);
  // 全部閉じる
  await page.getByRole('button', { name: '全部閉じる' }).click();
  await page.waitForTimeout(400);
  await checkTree(page, '全部閉じる');
  console.log('全部閉じる後の closedTreeRows:', await page.evaluate(() => (window.__grid.getState().closedTreeRows ?? []).length));
  console.log('アクティブセル:', JSON.stringify(await page.evaluate(() => window.__grid.getActiveCell())));
  await shot(page, 's1-collapsed');
  console.log('onTreeRowOpenChange の回数(全部開く / 閉じるでは呼ばない):', await page.evaluate(() => window.__openLog.length));
  console.log('onStateChange の回数:', await page.evaluate(() => window.__stateLog.length));
  console.log('--- console');
  console.log(logs.join('\n'));
  await browser.close();
})();