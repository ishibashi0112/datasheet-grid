const { open, shot } = require('./lib.cjs');
(async () => {
  const port = process.argv[2] || '5675';
  const tag = process.argv[3] || 'solid';
  const { browser, page, logs } = await open(`http://localhost:${port}/?presence=off`, { colorScheme: 'dark' });
  await page.evaluate(() => { const a = window.__app; a.setExtra([{ id: 'around-removed', rowKeys: ['S-00281', 'S-00283'], columnKeys: ['staff', 'store'], label: '削除の前後', color: '#0891b2' }]); });
  await page.waitForTimeout(300);
  await shot(page, `dark-${tag}-top`);
  // 削除の行と追加の行の周り(▼ で削除の行へ)
  for (let i = 0; i < 40; i++) { await page.click('[data-test=next]'); await page.waitForTimeout(60); if (await page.evaluate(() => !!document.querySelector('.ssg-body-row--change-target'))) break; }
  await page.waitForTimeout(300);
  await shot(page, `dark-${tag}-removed`);
  // アクティブセルの説明(範囲の中)
  await page.evaluate(() => { document.querySelector('.ssg-scroll-container').scrollTop = 0; });
  await page.waitForTimeout(200);
  await page.locator('.ssg-body-row[data-row-key="S-00010"] [data-ssg-col-key="staff"]').click();
  const d = await page.evaluate(() => document.querySelector('.ssg-body-cell[id$=active-cell]')?.getAttribute('aria-description'));
  console.log('active cell in 確認中: aria-description =', d);
  await page.keyboard.press('F2'); await page.keyboard.type('X'); await page.keyboard.press('Enter'); await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(200);
  console.log('changed cell in 確認中: aria-description =', await page.evaluate(() => document.querySelector('.ssg-body-cell[id$=active-cell]')?.getAttribute('aria-description')));
  await shot(page, `dark-${tag}-edited`);
  console.log(logs.filter((l) => !l.includes('[vite]')).join('\n').slice(0, 1500));
  await browser.close();
})();
