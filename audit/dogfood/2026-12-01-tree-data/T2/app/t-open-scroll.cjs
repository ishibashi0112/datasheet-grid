const L = require('./lib.cjs');
const top = (page) => page.evaluate(() => document.querySelector('.ssg-scroll-container').scrollTop);
(async () => {
  for (const follow of ['', 'row']) {
    const { browser, page, logs } = await L.open('?arrive=0' + (follow ? '&follow=' + follow : ''));
    const keys = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 12).map((e) => e.dataset.rowKey));
    const mitsu = keys[1];
    await L.clickCell(page, keys[5], 'owner');
    await L.settle(page, 200);
    const t0 = await top(page);
    await L.shot(page, `open-scroll-before-${follow || 'position'}`);
    const tb = await L.toggleBox(page, mitsu);
    await page.mouse.click(tb.x, tb.y);
    await L.settle(page, 700);
    const t1 = await top(page);
    const mitsuBox = await L.rowBox(page, mitsu);
    console.log(`follow=${follow || 'position'} scrollTop ${t0} -> ${t1}; 見積の行 y=${mitsuBox && Math.round(mitsuBox.y)}`);
    await L.shot(page, `open-scroll-after-${follow || 'position'}`);
    // アクティブセルが無いときは?
    await browser.close();
  }
  // アクティブセルが左の固定? 名前の列(中央)ではどうか: 見積の 1 つ下の行の名前のセルを選んでから開く
  const { browser, page } = await L.open('?arrive=0');
  const keys = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].slice(0, 12).map((e) => e.dataset.rowKey));
  await L.clickCell(page, keys[18], 'name');
  await L.settle(page, 200);
  const t0 = await top(page);
  const tb = await L.toggleBox(page, keys[1]);
  await page.mouse.click(tb.x, tb.y);
  await L.settle(page, 700);
  console.log('active row 18 (bottom of screen), open 見積: scrollTop', t0, '->', await top(page));
  await browser.close();
})();
