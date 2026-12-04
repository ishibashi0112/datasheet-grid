const { launch, sleep } = require('./helpers.cjs');
(async () => {
  const { browser, page, logs } = await launch({ scale: 1 });
  await page.evaluate(() => { window.__app.setPresenceFrozen(true); window.__app.setMotion('on'); });
  await sleep(300);
  const cell = (rk, ck) => page.locator(`.ssg-body-row[data-row-key="${rk}"] [data-ssg-col-key="${ck}"]`).first();
  const val = (rk, k) => page.evaluate(([rk, k]) => window.__app.rows().find((r) => r.code === rk)[k], [rk, k]);
  const desc = () => page.evaluate(() => { const a = document.querySelector('[role=gridcell][aria-selected=true], .ssg-body-cell--active'); const ad = document.activeElement; return { activeDesc: ad?.getAttribute('aria-description'), activeId: ad?.getAttribute('aria-activedescendant'), cells: [...document.querySelectorAll('[aria-description]')].slice(0, 5).map((e) => (e.getAttribute('data-ssg-col-key') || e.className) + ':' + e.getAttribute('aria-description')) }; });
  // 1) 枠(塗り)の上からダブルクリックで編集
  let b = await cell('S10-5140', 'q2').boundingBox();
  await page.mouse.dblclick(b.x + b.width / 2, b.y + b.height / 2);
  await sleep(300);
  const editorVisible = await page.locator('.ssg-root input, .ssg-root textarea').count();
  await page.screenshot({ path: 'shots/edit-01-editor-in-frame.png', clip: { x: 480, y: 280, width: 400, height: 200 } });
  await page.keyboard.press('Control+a');
  await page.keyboard.type('5000');
  await page.keyboard.press('Enter');
  await sleep(300);
  console.log('dblclick edit q2 S10-5140 ->', await val('S10-5140', 'q2'), 'editors', editorVisible);
  // 2) 単クリック + 打ち始め
  b = await cell('S10-5150', 'q3').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await sleep(200);
  console.log('desc after click in review', JSON.stringify(await desc()));
  await page.keyboard.type('6000');
  await page.keyboard.press('Enter');
  await sleep(300);
  console.log('typed q3 S10-5150 ->', await val('S10-5150', 'q3'));
  // 3) ほかの人のセルで編集(高橋: S10-5200 / q3)
  const pres = await page.evaluate(() => document.querySelector('[data-ssg-range-decoration="user-u-takahashi"]').getBoundingClientRect().toJSON());
  b = await cell('S10-5200', 'q3').boundingBox();
  console.log('takahashi frame', Math.round(pres.left), Math.round(pres.top), 'cell', Math.round(b.x), Math.round(b.y));
  await page.mouse.dblclick(b.x + b.width / 2, b.y + 6); // 名札の近くを押す
  await sleep(300);
  await page.keyboard.press('Control+a');
  await page.keyboard.type('4300');
  await page.keyboard.press('Enter');
  await sleep(300);
  console.log('edit under takahashi ->', await val('S10-5200', 'q3'));
  // 名札の上を押す(名札は上の行のセルにかかる)
  const lab = await page.locator('[data-ssg-range-decoration="user-u-takahashi"] .ssg-range-decoration-label').boundingBox();
  await page.mouse.click(lab.x + lab.width / 2, lab.y + 3);
  await sleep(200);
  console.log('clicked on label top part -> active', JSON.stringify(await page.evaluate(() => window.__app.grid().getActiveCell())));
  // 4) 範囲を選ぶ(枠をまたいで)
  const a1 = await cell('S10-5120', 'q1').boundingBox();
  const a2 = await cell('S10-5170', 'q4').boundingBox();
  await page.mouse.move(a1.x + 20, a1.y + 10);
  await page.mouse.down();
  await page.mouse.move(a2.x + 40, a2.y + 20, { steps: 8 });
  await page.mouse.up();
  await sleep(400);
  await page.screenshot({ path: 'shots/edit-02-selection-over-frame.png', clip: { x: 480, y: 270, width: 600, height: 300 } });
  // 5) 未保存の印 + 枠
  b = await cell('S10-5140', 'q2').boundingBox();
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
  await sleep(200);
  console.log('desc unsaved+label', JSON.stringify(await desc()));
  await page.mouse.move(b.x + 30, b.y + 18);
  await sleep(900);
  const tip = await page.locator('.ssg-tooltip').allTextContents();
  console.log('tooltip on unsaved cell in frame', tip);
  await page.screenshot({ path: 'shots/edit-03-unsaved-tooltip.png', clip: { x: 480, y: 270, width: 600, height: 300 } });
  // 6) 検索
  await page.keyboard.press('Control+f');
  await sleep(200);
  await page.keyboard.type('7,');
  await sleep(600);
  await page.screenshot({ path: 'shots/edit-04-find.png' });
  await page.keyboard.press('Escape');
  console.log('unsaved', JSON.stringify(await page.evaluate(() => window.__app.grid().getChanges())).slice(0, 600));
  console.log(logs.join('\n'));
  await browser.close();
})();
