const h = require('./h.cjs');
(async () => {
  const { browser, page, logs } = await h.open();
  await h.clickCell(page, 'SO-26-00003', 'note');
  await page.keyboard.type('R&D <部> "至急" \'確認\'');
  await page.keyboard.press('Enter');
  await h.clickCell(page, 'SO-26-00003', 'momRate');
  await page.keyboard.press('Delete');
  await page.waitForTimeout(200);
  await h.clickCell(page, 'SO-26-00003', 'momRate');
  await h.clickCell(page, 'SO-26-00003', 'note', { modifiers: ['Shift'] });
  await page.keyboard.press('Control+c'); await page.waitForTimeout(300);
  const c = await h.readClip(page);
  console.log(JSON.stringify(c['text/plain']));
  console.log(c['text/html'].replace(/padding:4px 8px;border:1px solid #e2e5e9;/g, ''));
  console.log(logs);
  await browser.close();
})();
