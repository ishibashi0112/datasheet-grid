const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0');
  console.log('state0', JSON.stringify(await page.evaluate(() => { const s = window.__t2.grid().getState(); return { closed: s.closedTreeRows?.length, sample: s.closedTreeRows?.slice(0, 5) }; })));
  await L.verify(page, {}, 'initial');
  // 印を押して「見積」を開く
  const firstFolder = await page.evaluate(() => document.querySelectorAll('.ssg-body-row[data-pane="center"]')[1].dataset.rowKey);
  const tb = await L.toggleBox(page, firstFolder);
  await page.mouse.click(tb.x, tb.y);
  await L.settle(page, 400);
  await L.verify(page, {}, 'after open ' + firstFolder);
  console.log('events', JSON.stringify(await page.evaluate(() => window.__t2.treeOpenEvents)));
  await L.shot(page, 'basic-open1');
  // キーで閉じる
  await L.clickCell(page, firstFolder, 'name');
  await page.keyboard.press('Alt+Shift+ArrowUp');
  await L.settle(page, 400);
  await L.verify(page, {}, 'after Alt+Shift+Up');
  await page.keyboard.press('Alt+Shift+ArrowDown');
  await L.settle(page, 400);
  await L.verify(page, {}, 'after Alt+Shift+Down');
  console.log('events', JSON.stringify(await page.evaluate(() => window.__t2.treeOpenEvents)));
  // 全部開く
  await page.click('[data-testid=expand-all]');
  await L.settle(page, 500);
  const r1 = await L.verify(page, {}, 'expandAll');
  console.log('closed after expandAll', await page.evaluate(() => window.__t2.grid().getState().closedTreeRows?.length));
  await L.shot(page, 'basic-expandall');
  // Ctrl+End
  await L.clickCell(page, await page.evaluate(() => document.querySelectorAll('.ssg-body-row[data-pane="center"]')[2].dataset.rowKey), 'size');
  await page.keyboard.press('Control+End');
  await L.settle(page, 500);
  await L.verify(page, {}, 'Ctrl+End');
  console.log('active', JSON.stringify(await L.activeInfo(page)));
  await L.shot(page, 'basic-ctrlend');
  await page.keyboard.press('Control+Home');
  await L.settle(page, 300);
  // 全部閉じる
  await page.click('[data-testid=collapse-all]');
  await L.settle(page, 500);
  await L.verify(page, {}, 'collapseAll');
  console.log('active', JSON.stringify(await L.activeInfo(page)));
  await L.shot(page, 'basic-collapseall');
  console.log('events total', await page.evaluate(() => window.__t2.treeOpenEvents.length), 'stateChanges', await page.evaluate(() => window.__t2.stateChanges));
  console.log('LOGS\n' + logs.join('\n'));
  await browser.close();
})();
