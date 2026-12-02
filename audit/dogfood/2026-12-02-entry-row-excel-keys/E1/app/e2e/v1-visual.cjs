// 見た目(deviceScaleFactor 2): 入力行・下書き・足した行の線・下部バー・切り取りの点線・エディタ・ダーク
const L = require('./lib.cjs');
(async () => {
  const dark = process.argv[2] === 'dark';
  const pre = dark ? 'v-dark-' : 'v-light-';
  const { browser, page, logs } = await L.open({ dsf: 2 });
  if (dark) { await page.click('[data-testid=toggle-scheme]'); await page.waitForTimeout(400); }
  const gridBox = async () => page.locator('.ssg-root').boundingBox();
  const clipBottom = async (h = 260) => { const g = await gridBox(); return { x: g.x, y: g.y + g.height - h, width: Math.min(g.width, 1000), height: h }; };
  // 1) 空の入力行
  await page.click('[data-testid=add]'); await page.waitForTimeout(400);
  await L.shot(page, pre + '1-empty-newrow', await clipBottom());
  // 2) 得意先の検索エディタ(エディタの位置)
  await page.keyboard.type('C-01'); await page.waitForTimeout(500);
  await page.screenshot({ path: require('path').join(L.SHOTS, pre + '2-search-editor.png') });
  await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  // 3) 下書き
  await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.type('BLT-M6'); await page.keyboard.press('Tab');
  await page.keyboard.press('Tab'); await page.keyboard.type('5'); await page.keyboard.press('Tab');
  await page.waitForTimeout(300);
  await L.shot(page, pre + '3-draft', await clipBottom());
  await page.keyboard.press('Enter'); // 単価を開く?
  await page.keyboard.press('Escape');
  // 行にする(別の行を押す)
  await L.clickCell(page, 'o-296', 'productName'); await page.waitForTimeout(300);
  // 4) 既存行の編集と削除で、下部バーの件数
  await L.clickCell(page, 'o-295', 'qty'); await page.keyboard.type('1'); await page.keyboard.press('Enter');
  await L.checkRow(page, 'o-290'); await page.click('[data-testid=remove]'); await page.waitForTimeout(300);
  await page.evaluate(() => window.__app.grid().revealRow(window.__app.rows().slice(-1)[0].id)); await page.waitForTimeout(300);
  await L.shot(page, pre + '4-added-line-and-bar', await clipBottom(330));
  // 5) 切り取りの点線
  await L.clickCell(page, 'o-293', 'productCode'); await L.clickCell(page, 'o-294', 'qty', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+x'); await page.waitForTimeout(300);
  await L.shot(page, pre + '5-cut-marquee', await clipBottom(330));
  await page.keyboard.press('Escape');
  // 6) 入力行のアクティブセル(固定列の受注番号の上)
  await page.click('[data-testid=add]'); await page.waitForTimeout(300);
  await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(200);
  await L.shot(page, pre + '6-active-on-pinned-newrow', await clipBottom(200));
  await page.screenshot({ path: require('path').join(L.SHOTS, pre + '7-full.png') });
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
