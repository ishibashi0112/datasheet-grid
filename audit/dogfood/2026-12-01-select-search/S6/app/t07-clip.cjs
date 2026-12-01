const { open, shot, cellLocator, rowOf } = require('./lib.cjs');
const url = process.argv[2] ?? 'http://localhost:5616/';
(async () => {
  const { browser, page, logs } = await open(url);
  const clip = () => page.evaluate(() => navigator.clipboard.readText());
  const setClip = (t) => page.evaluate((t) => navigator.clipboard.writeText(t), t);
  const out = {};
  // 仕入先(clipboard: 'label')をコピー
  await (await cellLocator(page, 'r1', 'supplier')).click();
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(150);
  out.copySupplier = await clip();
  // 部品(clipboard 既定)をコピー
  await (await cellLocator(page, 'r1', 'partCode')).click();
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(150);
  out.copyPart = await clip();
  // 区分をコピー
  await (await cellLocator(page, 'r1', 'category')).click();
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(150);
  out.copyCategory = await clip();
  // 範囲: 部品〜仕入先 2 行
  await (await cellLocator(page, 'r1', 'partCode')).click();
  await (await cellLocator(page, 'r2', 'supplier')).click({ modifiers: ['Shift'] });
  await page.keyboard.press('Control+c');
  await page.waitForTimeout(150);
  out.copyRange = await clip();
  // 仕入先へ名前を貼る
  await setClip('山田製作所');
  await (await cellLocator(page, 'r3', 'supplier')).click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  out.pasteSupplierName = (await rowOf(page, 'r3')).supplier;
  // 仕入先へ読みがなを貼る(label ではない)
  await setClip('やまだせいさくしょ');
  await (await cellLocator(page, 'r4', 'supplier')).click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  out.pasteSupplierReading = (await rowOf(page, 'r4')).supplier;
  // 全角空白付きの名前
  await setClip('　山田製作所 ');
  await (await cellLocator(page, 'r5', 'supplier')).click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  out.pasteSupplierFullwidthSpace = (await rowOf(page, 'r5')).supplier;
  // 部品へ名前を貼る(clipboard 既定 = 値のまま)
  const before6 = await rowOf(page, 'r6');
  await setClip('六角ボルト M8×20');
  await (await cellLocator(page, 'r6', 'partCode')).click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  const after6 = await rowOf(page, 'r6');
  out.pastePartName = { before: before6.partCode + ' ' + before6.spec, after: after6.partCode + ' ' + after6.spec };
  // 部品へ品番を貼る → fillRow は呼ばれない(規格は前のまま)
  const before7 = await rowOf(page, 'r7');
  await setClip('P-000403');
  await (await cellLocator(page, 'r7', 'partCode')).click();
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(200);
  const after7 = await rowOf(page, 'r7');
  out.pastePartCode = { before: [before7.partCode, before7.spec, before7.unitPrice], after: [after7.partCode, after7.spec, after7.unitPrice] };
  // Excel から 2 列(部品 規格)の TSV
  out.fillRowCalls = await page.evaluate(() => window.__fillRowCalls);
  // Delete
  await (await cellLocator(page, 'r8', 'partCode')).click();
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  const r8 = await rowOf(page, 'r8');
  out.deletePart = [r8.partCode, r8.spec, r8.unitPrice];
  await (await cellLocator(page, 'r8', 'supplier')).click();
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  out.deleteSupplier = (await rowOf(page, 'r8')).supplier;
  out.fillRowCallsAfter = await page.evaluate(() => window.__fillRowCalls);
  console.log(await shot(page, '07-after-paste'));
  // CSV
  await page.click('[data-testid=show-csv]');
  await page.waitForTimeout(200);
  out.csvHead = (await page.textContent('[data-testid=csv]')).split('\n').slice(0, 10);
  console.log(JSON.stringify(out, null, 1));
  console.log(logs.filter(l => !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
