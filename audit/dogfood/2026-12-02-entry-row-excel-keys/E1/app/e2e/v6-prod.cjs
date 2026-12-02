const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open();
  await L.addOrder(page, { customer: 'C-001', code: 'BLT-M6', name: '六角ボルト M6', qty: 10, price: 12 });
  await L.clickCell(page, 'o-298', 'qty'); await page.keyboard.type('5'); await page.keyboard.press('Enter');
  await L.checkRow(page, 'o-297'); await page.click('[data-testid=remove]'); await page.waitForTimeout(300);
  await page.click('[data-testid=add]'); await page.keyboard.type('C-02'); await page.waitForTimeout(300); await page.keyboard.press('Tab'); await page.waitForTimeout(300);
  await L.shot(page, '90-prod-overview');
  console.log('console:', logs.filter((l) => !l.includes('DevTools')).join('\n') || '(なし)');
  await browser.close();
})();
