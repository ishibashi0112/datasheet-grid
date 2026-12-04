const { launch, checkDecorations, checkLabels, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch();
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('off'); });
  await sleep(300);
  const cell = (rk, ck) => page.locator(`.ssg-body-row[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`).first();
  const changes = () => page.evaluate(() => { const c = window.__app.grid().getChanges(); return { rowCount: c.rowCount, cellCount: c.cellCount, keys: c.rows.map((r) => `${r.rowKey}:${r.columnKeys.join('+')}`) }; });
  const badge = () => page.locator('text=/未保存 \\d+ 行/').first().textContent();
  // AI の取り込み
  await page.getByTestId('import-ai').click();
  await sleep(600);
  const ai = await page.evaluate(() => [...window.__app.aiCells()].map(([k, v]) => [k, v.length]));
  const aiTotal = ai.reduce((a, [, n]) => a + n, 0);
  const ch = await changes();
  console.log('AI cells', JSON.stringify(ai), 'total', aiTotal, 'changes', ch.rowCount, ch.cellCount, 'badge', await badge());
  const c = await checkDecorations(page);
  console.log('AI frames check', c.checkedCells, c.checkedFrames, c.problems.slice(0, 5));
  const marks = await page.evaluate(() => {
    let hidden = 0, total = 0;
    for (const mark of document.querySelectorAll('.ssg-unsaved-mark')) {
      total++;
      const mr = mark.getBoundingClientRect();
      for (const label of document.querySelectorAll('.ssg-range-decoration-label')) {
        const lr = label.getBoundingClientRect();
        if (mr.left >= lr.left - 0.5 && mr.right <= lr.right + 0.5 && mr.top >= lr.top - 0.5 && mr.bottom <= lr.bottom + 0.5) { hidden++; break; }
      }
    }
    return { hidden, total };
  });
  console.log('unsaved marks hidden by labels (visible area)', JSON.stringify(marks));
  await page.screenshot({ path: 'shots/save-01-ai.png' });
  // Ctrl+Z で AI の取り込みを戻せるか
  const b0 = await cell('S10-5100', 'dept').boundingBox();
  await page.mouse.click(b0.x + 20, b0.y + 10);
  await page.keyboard.press('Control+z');
  await sleep(400);
  console.log('after Ctrl+Z', JSON.stringify(await changes()).slice(0, 200));
  await page.keyboard.press('Control+Shift+z');
  await sleep(400);
  console.log('after redo', (await changes()).cellCount);
  // 保存(成功させる)
  await page.evaluate(() => window.__app.setForceFail(false));
  const before = await changes();
  await page.getByTestId('save').click();
  // 保存を待つ間に別のセルを直す
  await sleep(150);
  let b = await cell('S10-5100', 'q1').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await page.keyboard.type('9999');
  await page.keyboard.press('Enter');
  await sleep(1000);
  const log1 = await page.evaluate(() => window.__app.saveLog.map((l) => ({ ok: l.ok, n: l.payload.length, keys: l.payload.map((p) => `${p.code}:${p.columnKeys.join('+')}`) })));
  console.log('save log', JSON.stringify(log1.at(-1)).slice(0, 300));
  console.log('sent == changes before?', JSON.stringify(log1.at(-1).keys) === JSON.stringify(before.keys));
  console.log('after save changes', JSON.stringify(await changes()), 'badge', await badge());
  // サーバーの値と画面の値
  console.log('server S10-5100', JSON.stringify(await page.evaluate(() => window.__app.getServerRow('S10-5100'))));
  // 失敗させる
  await page.evaluate(() => window.__app.setForceFail(true));
  await page.getByTestId('save').click();
  await sleep(1000);
  console.log('after failed save', JSON.stringify(await changes()), 'badge', await badge());
  const notes = await page.locator('.mantine-Notification-root').allTextContents();
  console.log('notifications', notes.join(' | '));
  // revertChanges(ボタン)
  b = await cell('S10-5100', 'q1').boundingBox();
  await page.getByText('変更をすべて取り消す').click();
  await sleep(400);
  console.log('after revert', JSON.stringify(await changes()), 'value', await page.evaluate(() => window.__app.rows()[0].q1));
  await page.screenshot({ path: 'shots/save-02-after.png' });
  console.log(logs.join('\n'));
  await browser.close();
})();
