const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  const rowVals = (id, keys) => page.evaluate(([id, keys]) => { const r = window.__app.getRows().find((r) => r.id === id); return keys.map((k) => JSON.stringify(r[k])); }, [id, keys]);
  const desc = (id, k) => page.locator(`[data-row-key="${id}"] .ssg-body-cell[data-ssg-col-key="${k}"]`).first().getAttribute('aria-description');
  // メモ(元は空文字)に打って Delete
  log('P-00002 memo orig', await rowVals('P-00002', ['memo']));
  await L.typeInto(page, 'P-00002', 'memo', 'abc');
  await L.clickCell(page, 'P-00002', 'memo'); await page.keyboard.press('Delete'); await page.waitForTimeout(150);
  log('memo after Delete', await rowVals('P-00002', ['memo']), 'desc', await desc('P-00002', 'memo'));
  await L.checkMarks(page, 'memo typed then Delete');
  // メモ: 打って、F2 で全部消して Enter
  await L.typeInto(page, 'P-00003', 'memo', 'xyz');
  await L.clickCell(page, 'P-00003', 'memo'); await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.press('Backspace'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  log('memo after editor clear', await rowVals('P-00003', ['memo']), 'desc', await desc('P-00003', 'memo'));
  await L.checkMarks(page, 'memo typed then cleared in editor');
  // 空のメモに Delete(何も変わらない)
  await L.clickCell(page, 'P-00004', 'memo'); await page.keyboard.press('Delete'); await page.waitForTimeout(150);
  log('empty memo Delete', await rowVals('P-00004', ['memo']));
  await L.checkMarks(page, 'Delete on empty memo');
  // 在庫: Delete → 打ち直して元の値
  log('P-00005 stock orig', await rowVals('P-00005', ['stock']));
  await L.clickCell(page, 'P-00005', 'stock'); await page.keyboard.press('Delete'); await page.waitForTimeout(150);
  log('stock after Delete', await rowVals('P-00005', ['stock']), 'desc', await desc('P-00005', 'stock'));
  await L.typeInto(page, 'P-00005', 'stock', '31');
  log('stock retyped', await rowVals('P-00005', ['stock']));
  await L.checkMarks(page, 'stock delete+retype');
  // 在庫: 全角で元の値
  await L.typeInto(page, 'P-00006', 'stock', '9');
  await L.clickCell(page, 'P-00006', 'stock'); await page.keyboard.press('F2'); await page.keyboard.press('Control+a'); await page.keyboard.type('２２３'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  log('stock zenkaku', await rowVals('P-00006', ['stock']));
  await L.checkMarks(page, 'stock zenkaku retype original');
  // チェックボックス: Delete
  await L.clickCellEdge(page, 'P-00007', 'active'); await page.keyboard.press('Delete'); await page.waitForTimeout(150);
  log('checkbox Delete (orig false)', await rowVals('P-00007', ['active']), 'desc', await desc('P-00007', 'active'));
  await L.clickCellEdge(page, 'P-00008', 'active'); await page.keyboard.press('Delete'); await page.waitForTimeout(150);
  log('checkbox Delete (orig true)', await rowVals('P-00008', ['active']), 'desc', await desc('P-00008', 'active'));
  await page.keyboard.press('Space'); await page.waitForTimeout(150);
  log('checkbox then Space', await rowVals('P-00008', ['active']), 'desc', await desc('P-00008', 'active'));
  await L.checkMarks(page, 'checkbox');
  // 分類(select)の Delete
  await L.clickCell(page, 'P-00009', 'category'); await page.keyboard.press('Delete'); await page.waitForTimeout(150);
  log('select Delete', await rowVals('P-00009', ['category']), 'desc', await desc('P-00009', 'category'));
  // 仕入先を変えて元に戻す(fillRow)
  await L.clickCell(page, 'P-00010', 'supplierId'); await page.keyboard.type('Acme'); await page.waitForTimeout(300); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  log('supplier changed', await rowVals('P-00010', ['supplierId', 'supplierCode', 'currency']));
  await L.clickCell(page, 'P-00010', 'supplierId'); await page.keyboard.type('V-1085'); await page.waitForTimeout(300); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  log('supplier back', await rowVals('P-00010', ['supplierId', 'supplierCode', 'currency']));
  await L.checkMarks(page, 'supplier back to original');
  // 仕入先へ貼り付け(値のコード)
  await L.clickCell(page, 'P-00011', 'supplierId');
  await page.evaluate(() => navigator.clipboard.writeText('S0121'));
  await page.keyboard.press('Control+v'); await page.waitForTimeout(200);
  log('pasted supplier', await rowVals('P-00011', ['supplierId', 'supplierCode', 'currency']), await L.cellText(page, 'P-00011', 'supplierId'));
  await L.checkMarks(page, 'paste supplier');
  log((await L.changes(page)).rows.map((r) => [r.k, r.cols]));
  await browser.close();
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
})();
