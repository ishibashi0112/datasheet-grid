const { open, shot, sleep, MAIN, ime } = require('./lib.cjs');
(async () => {
  const { browser, page, logs } = await open();
  await page.evaluate(() => {
    const h = window.__s1.handle();
    const codes = ['C-0100', 'C-0002', 'C-0050', 'C-1999', 'C-0002', 'C-0777'];
    h.applyRows((prev) => prev.map((r, i) => (i < codes.length ? { ...r, customer: codes[i] } : r)));
  });
  await sleep(200);
  const header = page.locator(`${MAIN} [role="columnheader"]`).filter({ hasText: '得意先' }).first();
  const hb = await header.boundingBox();
  await page.mouse.click(hb.x + hb.width / 2, hb.y + hb.height / 2, { button: 'right' });
  await sleep(300);
  await page.locator('[role^="menuitem"]', { hasText: 'フィルター…' }).first().click();
  await sleep(500);
  const search = page.locator('.ssg-filter-popover input[type="text"]').first();
  const count = () => page.evaluate(() => document.querySelectorAll('.ssg-filter-popover input[type="checkbox"]').length + ' / ' + (document.querySelector('.ssg-filter-popover')?.textContent.match(/選択中[^件]*件/)?.[0] ?? ''));
  for (const q of ['大阪', 'おおさか', 'オオサカ', 'C-0002', 'ｵｵｻｶ']) {
    await search.fill(q);
    await sleep(400);
    console.log('filter search', q, '→', await count(), JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('.ssg-filter-popover label')].slice(0, 4).map((l) => l.textContent))));
  }
  await search.fill('大阪');
  await sleep(300);
  await shot(page, '13-filter-search');
  await search.press('Enter');
  await sleep(400);
  const vis = await page.evaluate((sel) => [...document.querySelectorAll(sel + ' .ssg-body-row[data-pane="center"]')].sort((a, b) => +a.dataset.rowIndex - +b.dataset.rowIndex).map((r) => r.querySelector('[data-ssg-col-key="customer"]')?.textContent), MAIN);
  console.log('after filter', JSON.stringify(vis));
  await page.keyboard.press('Escape');
  await sleep(200);
  await shot(page, '14-filtered');
  // フィルター中に検索の列を編集
  const cell = page.locator(`${MAIN} .ssg-body-row[data-row-index="0"] [data-ssg-col-key="customer"]`).first();
  const b = await cell.boundingBox();
  await page.mouse.dblclick(b.x + 50, b.y + 10);
  await sleep(200);
  await page.keyboard.type('C-0005');
  await page.keyboard.press('Enter');
  await sleep(400);
  const vis2 = await page.evaluate((sel) => [...document.querySelectorAll(sel + ' .ssg-body-row[data-pane="center"]')].sort((a, b) => +a.dataset.rowIndex - +b.dataset.rowIndex).map((r) => r.querySelector('[data-ssg-col-key="customer"]')?.textContent), MAIN);
  console.log('after edit in filter', JSON.stringify(vis2), JSON.stringify((await page.evaluate(() => window.__s1.rows())).slice(0, 6).map((r) => r.customer)));
  console.log(logs.join('\n'));
  await browser.close();
})();
