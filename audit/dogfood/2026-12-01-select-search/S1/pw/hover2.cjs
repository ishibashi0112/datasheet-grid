const { open, clickCell, sleep, listState, rows, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const idx = async () => { const s = await listState(page); return s.activedescendant ? Number(s.activedescendant.split('-').pop()) : null; };
  const scrollTop = () => page.evaluate(() => document.querySelector('[role="listbox"]').scrollTop);
  await clickCell(page, 5, 'customer');
  await page.keyboard.press('F2');
  await sleep(150);
  const lb = await page.locator('[role="listbox"]').boundingBox();
  await page.mouse.move(lb.x + 50, lb.y + 50);
  await sleep(100);
  console.log('after move: idx', await idx(), 'scrollTop', await scrollTop());
  await page.mouse.wheel(0, 600);
  await sleep(300);
  console.log('after wheel: idx', await idx(), 'scrollTop', await scrollTop());
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('PageDown');
    await sleep(150);
    console.log('PageDown: idx', await idx(), 'scrollTop', await scrollTop());
  }
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('ArrowDown');
    await sleep(150);
    console.log('ArrowDown: idx', await idx(), 'scrollTop', await scrollTop());
  }
  // マウスを少し動かさずに、一覧の外へ出してから
  await page.mouse.move(1200, 700);
  for (let i = 0; i < 2; i++) {
    await page.keyboard.press('PageDown');
    await sleep(150);
    console.log('PageDown(mouse outside): idx', await idx(), 'scrollTop', await scrollTop());
  }
  await browser.close();
})();
