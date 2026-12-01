const L = require('./lib.cjs');
const log = (...a) => console.log(...a);
(async () => {
  const { browser, page, logs } = await L.open({ query: process.env.Q || '' });
  const rowVals = (id, keys) => page.evaluate(([id, keys]) => { const r = window.__app.getRows().find((r) => r.id === id); return keys.map((k) => r[k]); }, [id, keys]);
  // 仕入先の列に setValue(仕入先コードと通貨も書く)を足す
  await page.evaluate(() => {
    const sup = new Map(window.__cols.base.find((c) => c.key === 'supplierId').editor.options.map((o) => [o.value, o.data]));
    window.__cols.set(window.__cols.base.map((c) => c.key === 'supplierId' ? { ...c, setValue: (row, v) => { const s = sup.get(v); return s ? { ...row, supplierId: v, supplierCode: s.code, currency: s.currency } : { ...row, supplierId: v }; } } : c));
  });
  await page.waitForTimeout(200);
  await L.clickCell(page, 'P-00002', 'supplierId'); await page.keyboard.type('Acme'); await page.waitForTimeout(300); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  log('after select', await rowVals('P-00002', ['supplierId', 'supplierCode', 'currency']));
  await L.clickCell(page, 'P-00002', 'supplierId', { button: 'right' }); await page.waitForTimeout(200);
  await page.locator('.ssg-menu-panel [role=menuitem]', { hasText: 'このセルの変更を取り消す' }).click(); await page.waitForTimeout(150);
  log('after revert cell (setValue col)', await rowVals('P-00002', ['supplierId', 'supplierCode', 'currency']));
  await L.checkMarks(page, 'setValue revert');
  // 貼り付けも
  await L.clickCell(page, 'P-00003', 'supplierId');
  await page.evaluate(() => navigator.clipboard.writeText('S0121'));
  await page.keyboard.press('Control+v'); await page.waitForTimeout(200);
  log('paste (setValue col)', await rowVals('P-00003', ['supplierId', 'supplierCode', 'currency']));
  await L.checkMarks(page, 'setValue paste');
  log((await L.changes(page)).rows.map((r) => [r.k, r.cols]));
  await browser.close();
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('React DevTools')).join('\n'));
})();
