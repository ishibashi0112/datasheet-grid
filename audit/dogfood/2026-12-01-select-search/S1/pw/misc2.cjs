const { open, clickCell, sleep, listState, rows, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const pr = () => page.evaluate(() => { const p = document.querySelector('.ssg-select-editor-popover'); const e = document.querySelector('.ssg-cell-editor'); return p && e ? { pop: [p.getBoundingClientRect().left, p.getBoundingClientRect().top].map(Math.round), ed: [e.getBoundingClientRect().left, e.getBoundingClientRect().bottom].map(Math.round) } : null; });
  // 一覧のスクロールバーを押す
  await clickCell(page, 0, 'productCode');
  await page.keyboard.press('F2');
  await sleep(200);
  const sc = await page.locator('.ssg-select-editor-scroller').boundingBox();
  const sw = await page.evaluate(() => { const s = document.querySelector('.ssg-select-editor-scroller'); return s.offsetWidth - s.clientWidth; });
  console.log('scrollbar width', sw);
  await page.mouse.move(sc.x + sc.width - 3, sc.y + 20);
  await page.mouse.down();
  await page.mouse.move(sc.x + sc.width - 3, sc.y + 120, { steps: 5 });
  await page.mouse.up();
  await sleep(200);
  console.log('after scrollbar drag', JSON.stringify(await listState(page)).slice(0, 100), 'scrollTop', await page.evaluate(() => document.querySelector('.ssg-select-editor-scroller')?.scrollTop));
  // ウィンドウの大きさを変える
  console.log('before resize', JSON.stringify(await pr()));
  await page.setViewportSize({ width: 1000, height: 900 });
  await sleep(400);
  console.log('after resize', JSON.stringify(await pr()), JSON.stringify(await listState(page)).slice(0, 60));
  await shot(page, '33-after-resize');
  console.log(logs.join('\n'));
  await browser.close();
})();
