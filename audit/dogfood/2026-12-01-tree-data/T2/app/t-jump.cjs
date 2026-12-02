const L = require('./lib.cjs');
const top = (page) => page.evaluate(() => Math.round(document.querySelector('.ssg-scroll-container').scrollTop));
(async () => {
  const { browser, page, logs } = await L.open('?arrive=0', { viewport: { width: 1400, height: 700 } });
  // 下の方のフォルダを開いて、その中のファイルを押す
  const keys = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].map((e) => e.dataset.rowKey));
  // 一番下の行(アーカイブの最後の子)までスクロール
  await page.keyboard.press('Control+End').catch(() => {});
  const sc = await page.evaluate(() => { const r = document.querySelector('.ssg-scroll-container').getBoundingClientRect(); return { x: r.x + 500, y: r.y + 200 }; });
  await page.mouse.move(sc.x, sc.y);
  for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 400);
  await L.settle(page, 300);
  const rowsNow = await page.evaluate(() => [...document.querySelectorAll('.ssg-body-row[data-pane="center"]')].map((e) => e.dataset.rowKey));
  const pick = rowsNow[rowsNow.length - 6];
  await L.clickCell(page, pick, 'type');
  await L.settle(page, 200);
  const a0 = await L.activeInfo(page);
  // 上へ戻る(ホイール)
  for (let i = 0; i < 10; i++) await page.mouse.wheel(0, -400);
  await L.settle(page, 300);
  const t0 = await top(page);
  await L.shot(page, 'jump-before');
  const folder = keys[1];
  const tb = await L.toggleBox(page, folder);
  await page.mouse.click(tb.x, tb.y);
  await L.settle(page, 600);
  const t1 = await top(page);
  const a1 = await L.activeInfo(page);
  console.log(`active ${a0.key}@${a0.ac.row}; scrolled back to top=${t0}; opened ${folder} → top=${t1}; active ${a1.key}@${a1.ac.row}; opened row visible? ${JSON.stringify(await L.rowBox(page, folder))}`);
  await L.shot(page, 'jump-after');
  await browser.close();
})();
