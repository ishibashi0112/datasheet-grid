const { launch, checkDecorations, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch();
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('on'); });
  await sleep(300);
  const cell = (rk, ck) => page.locator(`.ssg-body-row[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`).first();
  const chk = async (name) => { await sleep(600); const c = await checkDecorations(page); console.log(`== ${name}: cells=${c.checkedCells} frames=${c.checkedFrames}`, c.problems.slice(0, 5)); };
  // 2Q 昇順(applyState)→ 確認中の行のうち S10-5180(362)が上の方
  await page.evaluate(() => window.__app.grid().applyState({ sort: [{ columnKey: 'q2', direction: 'asc' }] }));
  await sleep(500);
  const idx0 = await page.evaluate(() => window.__app.grid().getViewRowIndex('S10-5180'));
  console.log('S10-5180 at', idx0);
  await chk('sorted');
  await page.screenshot({ path: 'shots/misc2-01-sorted.png' });
  await page.evaluate(() => window.__app.grid().revealRow('S10-5180', { columnKey: 'q2' }));
  await sleep(500);
  await chk('sorted-revealed');
  let b = await cell('S10-5180', 'q2').boundingBox();
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
  await sleep(300);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('6000');
  await page.keyboard.press('Enter');
  await sleep(800);
  const idx1 = await page.evaluate(() => window.__app.grid().getViewRowIndex('S10-5180'));
  console.log('S10-5180 after edit', idx1, 'value', await page.evaluate(() => window.__app.rows().find((r) => r.code === 'S10-5180').q2), 'active', JSON.stringify(await page.evaluate(() => window.__app.grid().getActiveCell())));
  await page.evaluate(() => window.__app.grid().revealRow('S10-5180', { columnKey: 'q2' }));
  await chk('after-edit-row-moved');
  await page.screenshot({ path: 'shots/misc2-02-moved.png' });
  // 列フィルター
  await page.evaluate(() => window.__app.grid().applyState({ sort: [], filters: { globalText: '', columnFilters: { dept: { kind: 'set', values: ['営業部', '開発部'] }, q2: { kind: 'number', op: 'gte', value: 4000 } } } }));
  await sleep(600);
  console.log('filters', JSON.stringify(await page.evaluate(() => window.__app.grid().getState().filters)), 'rows shown', await page.evaluate(() => document.querySelectorAll('.ssg-body-row[data-pane=center]').length));
  await page.locator('.ssg-scroll-container').evaluate((s) => (s.scrollTop = 0));
  await chk('filtered');
  await page.screenshot({ path: 'shots/misc2-03-filtered.png' });
  console.log(logs.join('\n'));
  await browser.close();
})();
