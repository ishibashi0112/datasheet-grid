// マウスが一覧の上に止まっているときのキー操作
const { open, clickCell, sleep, listState, rows, shot } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const idx = async () => { const s = await listState(page); return s.activedescendant ? Number(s.activedescendant.split('-').pop()) : null; };
  for (const mode of ['mouse-outside', 'mouse-over-list']) {
    await clickCell(page, 0, 'customer');
    await page.keyboard.press('F2');
    await sleep(200);
    if (mode === 'mouse-over-list') {
      const lb = await page.locator('[role="listbox"]').boundingBox();
      await page.mouse.move(lb.x + 60, lb.y + lb.height - 20); // 一覧の下の方に置いて止める
      await sleep(100);
    } else {
      await page.mouse.move(1000, 600);
    }
    const seq = [];
    seq.push('start=' + (await idx()));
    for (let i = 0; i < 12; i++) { await page.keyboard.press('ArrowDown'); await sleep(60); seq.push(await idx()); }
    seq.push('|PgDn');
    for (let i = 0; i < 3; i++) { await page.keyboard.press('PageDown'); await sleep(80); seq.push(await idx()); }
    console.log(mode, seq.join(' '));
    if (mode === 'mouse-over-list') await shot(page, '30-hover-keys');
    await page.keyboard.press('Enter');
    await sleep(100);
    console.log(mode, 'committed', (await rows(page))[0].customer);
  }
  console.log(logs.join('\n'));
  await browser.close();
})();
