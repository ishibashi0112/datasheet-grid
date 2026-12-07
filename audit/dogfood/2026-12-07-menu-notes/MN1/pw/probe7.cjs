const { open, menuItems, rightClick, click, cellBox } = require('./common.cjs');
(async () => {
  const { browser, page } = await open();
  const b = await rightClick(page, 'part-14', 'memo');
  console.log('cell', JSON.stringify(b), 'menu', JSON.stringify(await page.evaluate(() => document.querySelector('[role="menu"]')?.getBoundingClientRect().toJSON())));
  await page.screenshot({ path: '../shots/31-menu-bottom.png' });
  await page.keyboard.press('Escape');
  await click(page, 'part-14', 'memo');
  await page.keyboard.press('Shift+F2');
  await page.waitForTimeout(300);
  console.log('note', JSON.stringify(await page.evaluate(() => document.querySelector('.ssg-note-editor')?.getBoundingClientRect().toJSON())));
  await page.screenshot({ path: '../shots/32-note-bottom.png' });
  await page.keyboard.press('Escape');
  // 長い値の「で絞り込む」
  await page.evaluate(() => { const r = window.__mn1.rows(); });
  await click(page, 'part-8', 'memo');
  await page.evaluate(() => navigator.clipboard.writeText('仕入先の都合で来月以降の入荷になる見込み。代替品は P-00123 または P-00456 を使うこと。詳しくは購買課の山田さんまで'));
  await page.keyboard.press('Control+v');
  await page.waitForTimeout(300);
  await rightClick(page, 'part-8', 'memo');
  await page.screenshot({ path: '../shots/33-menu-long-value.png' });
  console.log('long', JSON.stringify(await page.evaluate(() => document.querySelector('[role="menu"]')?.getBoundingClientRect().toJSON())));
  await browser.close();
})();
