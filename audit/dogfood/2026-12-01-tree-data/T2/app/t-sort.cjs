const L = require('./lib.cjs');
const hdrPos = (page, title) => page.evaluate((t) => {
  const h = [...document.querySelectorAll('[role=columnheader]')].find((e) => e.textContent.trim().startsWith(t));
  const r = h.getBoundingClientRect();
  return { x: r.x + 30, y: r.y + r.height / 2 };
}, title);
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0');
  const h = await hdrPos(page, 'サイズ');
  await page.keyboard.down('Shift');
  await page.mouse.click(h.x, h.y);
  await page.keyboard.up('Shift');
  await L.settle(page, 500);
  console.log('sort', JSON.stringify(await page.evaluate(() => window.__t2.grid().getState().sort)));
  await L.verify(page, {}, 'size sort 1');
  await L.shot(page, 'sort-size-1');
  await page.keyboard.down('Shift');
  await page.mouse.click(h.x, h.y);
  await page.keyboard.up('Shift');
  await L.settle(page, 500);
  console.log('sort', JSON.stringify(await page.evaluate(() => window.__t2.grid().getState().sort)));
  await L.verify(page, {}, 'size sort 2');
  await L.shot(page, 'sort-size-2');
  await page.click('[data-testid=expand-all]');
  await L.settle(page, 600);
  for (const at of [0, 50000, 120000, 199990]) {
    await page.evaluate((i) => window.__t2.grid().scrollToRow(i, { align: 'center' }), at);
    await L.settle(page, 300);
    await L.verify(page, {}, 'size sort + expandAll @' + at);
  }
  // 名前で(構造だけ)
  const hn = await hdrPos(page, '名前');
  await page.keyboard.down('Shift');
  await page.mouse.click(hn.x, hn.y);
  await page.keyboard.up('Shift');
  await L.settle(page, 600);
  console.log('sort', JSON.stringify(await page.evaluate(() => window.__t2.grid().getState().sort)));
  for (const at of [0, 90000, 160000]) {
    await page.evaluate((i) => window.__t2.grid().scrollToRow(i, { align: 'center' }), at);
    await L.settle(page, 300);
    await L.verify(page, { exact: false }, 'name sort (structure) @' + at);
  }
  await page.evaluate(() => window.__t2.grid().scrollToRow(0));
  await L.settle(page, 300);
  await L.shot(page, 'sort-name');
  console.log('LOGS\n' + logs.join('\n'));
  await browser.close();
})();
