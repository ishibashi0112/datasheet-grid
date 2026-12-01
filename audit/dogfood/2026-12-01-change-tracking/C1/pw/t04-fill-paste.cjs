const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  const rowVals = (id, keys) => page.evaluate(([id, keys]) => { const r = window.__app.getRows().find((r) => r.id === id); return keys.map((k) => r[k]); }, [id, keys]);
  // 1. fillRow
  await L.clickCell(page, 'P-00001', 'supplierId');
  await page.keyboard.type('Acme');
  await page.waitForTimeout(300);
  log('listbox options', (await page.locator('[role=listbox] [role=option]').allInnerTexts()).slice(0, 3));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  log('P-00001 supplier/code/currency', await rowVals('P-00001', ['supplierId', 'supplierCode', 'currency']));
  await L.checkMarks(page, '1) fillRow');
  log((await L.changes(page)).rows.map((r) => [r.k, r.cols]));
  await L.shot(page, '04-fillrow', { clip: { x: 0, y: 190, width: 1500, height: 120 } });
  // tooltip of readonly cell currency
  let b = await L.cellBox(page, 'P-00001', 'currency');
  await page.mouse.move(b.x + 6, b.y + 6); await page.waitForTimeout(900);
  log('tooltip currency', await page.locator('.ssg-tooltip').allInnerTexts());
  // 2. undo / redo
  await page.keyboard.press('Control+z'); await page.waitForTimeout(150);
  log('after undo', await rowVals('P-00001', ['supplierId', 'supplierCode', 'currency']));
  await L.checkMarks(page, '2) undo fillRow');
  await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(150);
  await L.checkMarks(page, '2) redo fillRow');
  // 3. paste TSV (Excel)
  await L.clickCell(page, 'P-00002', 'price');
  await page.evaluate(() => navigator.clipboard.writeText('100\t5\r\n200\t6\r\n-5\t7\r\n'));
  await page.keyboard.press('Control+v'); await page.waitForTimeout(200);
  log('after paste', await rowVals('P-00002', ['price', 'stock']), await rowVals('P-00003', ['price', 'stock']), await rowVals('P-00004', ['price', 'stock']));
  await L.checkMarks(page, '3) paste');
  log((await L.changes(page)).rows.map((r) => [r.k, r.cols]));
  // 4. fill handle: P-00006 stock → down to P-00009
  await L.clickCell(page, 'P-00006', 'stock');
  await page.waitForTimeout(100);
  const fh = await page.locator('.ssg-fill-handle').boundingBox();
  log('fill handle', fh);
  const t = await L.cellBox(page, 'P-00009', 'stock');
  await page.mouse.move(fh.x + fh.width / 2, fh.y + fh.height / 2);
  await page.mouse.down();
  await page.mouse.move(fh.x + 2, t.y + t.height / 2, { steps: 8 });
  await page.mouse.up(); await page.waitForTimeout(200);
  log('after fill', await Promise.all(['P-00006', 'P-00007', 'P-00008', 'P-00009'].map((k) => rowVals(k, ['stock']))));
  await L.checkMarks(page, '4) fill handle');
  // 5. Delete on name range P-00011..P-00012 (name required + memo note)
  await L.clickCell(page, 'P-00011', 'name');
  await L.clickCell(page, 'P-00012', 'name', { modifiers: ['Shift'] });
  await page.keyboard.press('Delete'); await page.waitForTimeout(150);
  log('after delete', await rowVals('P-00011', ['name']), await rowVals('P-00012', ['name', 'memo']));
  await L.checkMarks(page, '5) delete');
  b = await L.cellBox(page, 'P-00012', 'name');
  await page.mouse.click(b.x + 600, b.y + 300); // move away
  await page.mouse.move(b.x + 20, b.y + 10); await page.waitForTimeout(900);
  log('tooltip name(err+note+unsaved)', JSON.stringify(await page.locator('.ssg-tooltip').allInnerTexts()));
  log('aria-desc', await page.locator('[data-row-key="P-00012"] .ssg-body-cell[data-ssg-col-key="name"]').first().getAttribute('aria-description'));
  await L.shot(page, '04-err-note-unsaved', { clip: { x: 0, y: 130, width: 800, height: 560 } });
  const ctx2 = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 1500, height: 900 } });
  await browser.close();
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
})();
