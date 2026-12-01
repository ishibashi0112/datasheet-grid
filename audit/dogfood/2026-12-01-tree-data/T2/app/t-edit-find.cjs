const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0&fail=0&reveal=flushSync', { dsf: 2 });
  // 深いファイルを見せて、名前を F2 で編集
  await page.click('[data-testid=reveal]');
  await L.settle(page, 500);
  await page.evaluate(() => window.__t2.grid().focus());
  await page.keyboard.press('F2');
  await L.settle(page, 300);
  const ed = await page.evaluate(() => {
    const input = document.activeElement;
    const cell = document.querySelector('.ssg-body-row[data-pane="center"][data-row-key="deep-file"] .ssg-tree-cell');
    const toggleArea = cell.querySelector('.ssg-tree-spacer') || cell.querySelector('.ssg-tree-toggle');
    const ir = input.getBoundingClientRect();
    const cr = cell.getBoundingClientRect();
    const tr = toggleArea.getBoundingClientRect();
    return { tag: input.tagName, value: input.value, inputLeft: Math.round(ir.left), inputRight: Math.round(ir.right), cellLeft: Math.round(cr.left), cellRight: Math.round(cr.right), spacerRight: Math.round(tr.right), inputW: Math.round(ir.width) };
  });
  console.log('editor', JSON.stringify(ed));
  const b = await L.rowBox(page, 'deep-file');
  await page.screenshot({ path: L.SHOTS + '/edit-deep.png', clip: { x: 0, y: b.y - 80, width: 700, height: 160 } });
  await page.keyboard.press('End');
  await page.keyboard.type('_改');
  await page.keyboard.press('Enter');
  await L.settle(page, 300);
  console.log('after edit name', await page.evaluate(() => window.__t2.rows().find((r) => r.id === 'deep-file').name));
  // 打ち始めで編集(名前のセルで文字を打つ)
  await page.keyboard.press('ArrowUp');
  await page.keyboard.type('tree2');
  await L.settle(page, 200);
  await page.keyboard.press('Escape');
  // 親の集計のセル(サイズ)を Delete / 打ち込み
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Delete');
  await L.settle(page, 200);
  // 検索: 閉じた中の行
  await page.click('[data-testid=collapse-all]');
  await L.settle(page, 300);
  await page.evaluate(() => (window.__t2.treeOpenEvents.length = 0));
  await page.evaluate(() => window.__t2.grid().focus());
  await page.keyboard.press('Control+f');
  await L.settle(page, 300);
  await page.keyboard.type('ツリーの組み立て');
  await page.waitForTimeout(1500);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  const f = await page.evaluate(() => ({ events: window.__t2.treeOpenEvents.length, vi: window.__t2.grid().getViewRowIndex(window.__t2.rows().find((r) => r.name === 'ツリーの組み立て.ts').id), marks: document.querySelectorAll('.ssg-find-mark').length, cur: document.querySelectorAll('.ssg-find-mark--current').length, bar: document.querySelector('[class*=find]')?.innerText }));
  console.log('find', JSON.stringify(f));
  await L.verify(page, {}, 'after find');
  await page.screenshot({ path: L.SHOTS + '/find-closed.png' });
  console.log('LOGS\n' + logs.join('\n'));
  await browser.close();
})();
