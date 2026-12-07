const L = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await L.open({ query: '' });
  await L.input(page, 'name').click();
  await page.keyboard.type('ボルト'); await page.keyboard.press('Enter');
  await L.settle(page, 400);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Control+f');
  await page.waitForTimeout(400);
  await page.keyboard.type('M5');
  await page.waitForTimeout(800);
  const fb = await page.evaluate(() => { const b = document.querySelector('[class*="find-bar"]'); const r = b?.getBoundingClientRect(); const hr = document.querySelector('.ssg-header-filter-row')?.getBoundingClientRect(); return { bar: r && [r.x, r.y, r.width, r.height].map(Math.round), filterRow: hr && [hr.x, hr.y, hr.width, hr.height].map(Math.round), text: b?.innerText.replace(/\s+/g, ' ') }; });
  console.log('find', JSON.stringify(fb));
  await page.screenshot({ path: '../shots/v16-find.png', clip: { x: 0, y: 120, width: 1440, height: 300 } });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  // 編集して保存
  const ac = await page.evaluate(() => window.__grid.getActiveCell());
  console.log('active after find', JSON.stringify(ac), JSON.stringify(await L.activeInfo(page)));
  await page.evaluate(() => window.__grid.setActiveCell?.({ row: 0, col: 4 }));
  await page.waitForTimeout(100);
  await page.keyboard.type('12');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  console.log('unsaved', await page.locator('[data-testid="unsaved"]').textContent(), JSON.stringify(await page.evaluate(() => { const c = window.__grid.getChanges(); return c.rows.map(r => [r.rowKey, r.columnKeys]); })));
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: '保存', exact: true }).click().catch(() => {});
    await page.waitForTimeout(1200);
    console.log('save try', i, await page.locator('[data-testid="message"]').textContent().catch(() => ''), await page.locator('[data-testid="unsaved"]').textContent());
    if ((await page.locator('[data-testid="unsaved"]').textContent()).includes(' 0 ')) break;
  }
  console.log(logs.filter((l) => !l.includes('vite') && !l.includes('DevTools')));
  await browser.close();
})();
