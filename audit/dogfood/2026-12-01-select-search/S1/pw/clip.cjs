// コピー・TSV の貼り付け・フィルハンドル・Delete を検索の列へ
const { open, shot, clickCell, sleep, listState, rows, changeCount, cellSel } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  const fills = () => page.evaluate(() => window.__s1.fillRowCalls.length);
  const clipRead = () => page.evaluate(() => navigator.clipboard.readText());
  const clipWrite = (t) => page.evaluate((t) => navigator.clipboard.writeText(t), t);
  // 準備
  await clickCell(page, 0, 'customer');
  await page.keyboard.type('C-0005'); await page.keyboard.press('Tab');
  await page.keyboard.type('BLT-S-M6-20'); await page.keyboard.press('Tab');
  await sleep(150);
  await clickCell(page, 0, 'qty');
  await page.keyboard.type('10'); await page.keyboard.press('Enter');
  await sleep(150);
  console.log('fills after prep', await fills());

  // コピー
  await clickCell(page, 0, 'customer');
  await page.keyboard.press('Control+c'); await sleep(100);
  console.log('copy customer →', JSON.stringify(await clipRead()));
  await clickCell(page, 0, 'productCode');
  await page.keyboard.press('Control+c'); await sleep(100);
  console.log('copy product →', JSON.stringify(await clipRead()));
  // 行全体の範囲コピー(得意先〜金額)
  await clickCell(page, 0, 'customer');
  await page.keyboard.press('Shift+ArrowRight'); await page.keyboard.press('Shift+ArrowRight'); await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Control+c'); await sleep(100);
  console.log('copy range →', JSON.stringify(await clipRead()));
  await page.keyboard.press('Escape');

  // Excel からの TSV の貼り付け(品番の列に 3 行)
  const f0 = await fills();
  await clipWrite('NUT-S-M6\nBRG-S-6204\nXXX-999');
  await clickCell(page, 1, 'productCode');
  await page.keyboard.press('Control+v'); await sleep(200);
  let r = await rows(page);
  for (const i of [1, 2, 3]) console.log('paste row', i, JSON.stringify({ code: r[i].productCode, name: r[i].productName, unit: r[i].unit, price: r[i].unitPrice }));
  console.log('fillRow calls on paste', (await fills()) - f0);
  await shot(page, '08-paste-product');
  // 得意先の列へ名前を貼る(clipboard: 'label' なし)
  await clipWrite('有限会社神戸商事\tBLT-S-M6-20');
  await clickCell(page, 4, 'customer');
  await page.keyboard.press('Control+v'); await sleep(200);
  r = await rows(page);
  console.log('paste customer name →', JSON.stringify(r[4].customer), 'product', r[4].productCode, r[4].productName);
  const cellText = await page.locator(cellSel(4, 'customer')).first().textContent();
  console.log('cell text', cellText);
  // 貼った名前のセルを F2 で開くと?
  await clickCell(page, 4, 'customer');
  await page.keyboard.press('F2'); await sleep(150);
  console.log('F2 on pasted name', JSON.stringify(await listState(page)));
  await page.keyboard.press('Escape');

  // フィルハンドル: 行 0 の得意先 / 品番(2 列)を下へ 3 行
  await clickCell(page, 0, 'customer');
  await page.keyboard.press('Shift+ArrowRight');
  await sleep(150);
  const h = await page.locator('.ssg-fill-handle').first().boundingBox();
  const target = await page.locator(cellSel(3, 'productCode')).first().boundingBox();
  console.log('fill handle', JSON.stringify(h));
  const f1 = await fills();
  // 行 1-3 は上で貼り付け済みなので行 5-8 へ: まず行 0 → 行 5 の位置へは届かないので、別の行で
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  const t2 = await page.locator(cellSel(7, 'productCode')).first().boundingBox();
  await page.mouse.move(t2.x + t2.width / 2, t2.y + t2.height / 2, { steps: 10 });
  await sleep(200);
  await shot(page, '09-fill-dragging');
  await page.mouse.up();
  await sleep(300);
  r = await rows(page);
  for (let i = 0; i <= 7; i++) console.log('fill row', i, JSON.stringify({ c: r[i].customer, code: r[i].productCode, name: r[i].productName, price: r[i].unitPrice }));
  console.log('fillRow calls on fill', (await fills()) - f1);
  await shot(page, '10-fill-done');

  // Delete
  await clickCell(page, 0, 'productCode');
  await page.keyboard.press('Delete'); await sleep(150);
  r = await rows(page);
  console.log('delete product →', JSON.stringify({ code: r[0].productCode, name: r[0].productName, unit: r[0].unit, price: r[0].unitPrice, qty: r[0].qty }));
  console.log(logs.join('\n'));
  await browser.close();
})();
