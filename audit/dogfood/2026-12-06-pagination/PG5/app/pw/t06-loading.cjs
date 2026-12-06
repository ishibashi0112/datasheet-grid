const { open, shot, visibleRows, verifyRendered, cellAtHeader, pagerClick, wheelBody, firstVisibleHeader } = require('./common.cjs');
(async () => {
  const mode = process.argv[2] || 'signal';
  const base = process.argv[3] || 'http://localhost:5685';
  const { browser, page, logs } = await open(`${base}/?mode=${mode}&delay=2000&savefail=0`);
  const log = (...a) => console.log(...a);
  const info = () => page.evaluate(() => window.__pg5.grid()?.getPageInfo());
  const nChanges = () => page.evaluate(() => window.__pg5.debug.rowsChanges.length);
  // 骨組みの行: 押す・キー
  await page.waitForTimeout(500);
  const sk = await page.evaluate(() => ({
    skeletonRows: document.querySelectorAll('[aria-hidden="true"] .ssg-skeleton, .ssg-skeleton-row, [class*="skeleton"]').length,
    rowcount: document.querySelector('[role="grid"]').getAttribute('aria-rowcount'),
    noRows: document.body.textContent.includes('表示する行がありません'),
    topChip: document.querySelector('.ssg-top-bar, [class*="top-bar"]')?.textContent?.slice(0, 80),
    bottom: document.querySelector('.ssg-bottom-bar')?.textContent,
  }));
  log('skeleton', JSON.stringify(sk));
  const box = await page.locator('.ssg-scroll-container').boundingBox();
  await page.mouse.click(box.x + 300, box.y + 200);
  await page.keyboard.type('abc');
  await page.keyboard.press('Control+V');
  log('after click/type on skeleton: rowsChanges', await nChanges(), 'sel', JSON.stringify(await page.evaluate(() => window.__pg5.grid()?.getSelection())), 'editor?', await page.evaluate(() => !!document.querySelector('.ssg-root input:not(.ssg-pager-size-select)')));
  await page.waitForFunction(() => window.__pg5.rows().length > 0, null, { timeout: 15000 });
  await page.waitForTimeout(400);
  log('after load sel', JSON.stringify(await page.evaluate(() => window.__pg5.grid()?.getSelection())), 'rowsChanges', await nChanges());
  // 5 ページ目へ → 再読み込み(行は残る)
  await page.evaluate(() => window.__pg5.grid().setPage(4));
  await page.waitForTimeout(300);
  let c = await cellAtHeader(page, 205, 'memo');
  await page.mouse.click(c.x, c.y);
  await page.click('[data-testid="reload"]');
  await page.waitForTimeout(300);
  const busy = await page.evaluate(() => ({
    ariaBusy: document.querySelector('[role="grid"]').getAttribute('aria-busy'),
    rootLoading: !!document.querySelector('.ssg-root--loading'),
    bar: !!document.querySelector('.ssg-refetch-bar'),
    veil: !!document.querySelector('.ssg-refetch-veil'),
    bottom: document.querySelector('.ssg-bottom-bar')?.textContent,
  }));
  log('reloading', JSON.stringify(busy), 'page', (await info()).page);
  await shot(page, `t06-${mode}-reloading.png`);
  // 読み込み中に編集・Delete・貼り付けをしてみる
  c = await cellAtHeader(page, 206, 'memo');
  await page.mouse.click(c.x, c.y);
  const n0 = await nChanges();
  await page.keyboard.type('x');
  await page.waitForTimeout(100);
  const editorOpen = await page.evaluate(() => !!document.querySelector('.ssg-root [class*="editor"] input, .ssg-root textarea, .ssg-cell-editor'));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Delete');
  await page.keyboard.press('F2');
  await page.waitForTimeout(100);
  const editorOpenF2 = await page.evaluate(() => !!document.querySelector('.ssg-root [class*="editor"] input, .ssg-root textarea, .ssg-cell-editor'));
  await page.keyboard.press('Escape');
  await page.keyboard.press('Control+C');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Control+V');
  await page.waitForTimeout(100);
  log('edits while loading: rowsChanges', (await nChanges()) - n0, 'editor opened by typing', editorOpen, 'by F2', editorOpenF2);
  // 並べ替え(できる)→ 1 ページ目へ
  // ページを替える(できる?)
  await pagerClick(page, '次のページ');
  await page.waitForTimeout(200);
  log('page change while loading', (await info()).page);
  await page.waitForFunction(() => !document.querySelector('.ssg-root--loading'), null, { timeout: 15000 });
  await page.waitForTimeout(300);
  log('after reload page', JSON.stringify(await info()), 'verify', JSON.stringify((await verifyRendered(page)).problems));
  // 30 ページ目へ → 店舗を渋谷店に(行が減る)
  await page.evaluate(() => window.__pg5.grid().setPage(29));
  await page.waitForTimeout(300);
  await page.selectOption('[data-testid="shop"]', '渋谷店');
  await page.waitForTimeout(300);
  await shot(page, `t06-${mode}-shop-loading.png`);
  await page.waitForFunction(() => !document.querySelector('.ssg-root--loading'), null, { timeout: 15000 });
  await page.waitForTimeout(300);
  log('after shop change', JSON.stringify(await info()), 'pageEvents tail', JSON.stringify(await page.evaluate(() => window.__pg5.debug.pageEvents.slice(-2))), 'verify', JSON.stringify((await verifyRendered(page)).problems));
  await shot(page, `t06-${mode}-shop-loaded.png`);
  log('LOGS\n' + logs.filter((l) => !l.includes('[vite]')).join('\n').slice(0, 3000));
  await browser.close();
})();
