const L = require('./lib.cjs');
(async () => {
  const { browser, page } = await L.open('/');
  await (await L.cellLocator(page, 'INQ-00001', 'subject')).click();
  await page.keyboard.press('Control+f');
  await page.keyboard.type('Kyoto');
  await L.waitCount(page);
  await (await L.cellLocator(page, 'INQ-00005', 'subject')).click();
  const a0 = await page.evaluate(() => document.activeElement.className);
  await page.keyboard.press('Control+f');
  await page.waitForTimeout(200);
  const s1 = await L.findState(page);
  await (await L.cellLocator(page, 'INQ-00005', 'subject')).click();
  await page.keyboard.press('Control+h');
  await page.waitForTimeout(200);
  const s2 = await L.findState(page);
  await (await L.cellLocator(page, 'INQ-00005', 'subject')).click();
  await page.click('[data-testid="btn-replace"]');
  await page.waitForTimeout(200);
  const s3 = await L.findState(page);
  // Ctrl+H on checkbox / buttons
  await page.focus(L.F.check);
  await page.keyboard.press('Control+h');
  const s4 = await L.findState(page);
  console.log({ afterClickGrid: a0, ctrlF: [s1.active, s1.replaceOpen, s1.query], ctrlH: [s2.active, s2.replaceOpen], button: [s3.active, s3.replaceOpen], ctrlHonCheckbox: [s4.active, s4.replaceOpen] });
  await browser.close();
})();
