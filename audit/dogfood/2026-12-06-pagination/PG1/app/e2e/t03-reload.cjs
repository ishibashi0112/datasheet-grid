const { open, waitLoaded, pageInfo, cellBox, SHOTS } = require('./lib.cjs');
const S = (page) => page.evaluate(() => ({ url: location.search, pc: window.__pg1.log.pageChanges.map((p) => `${p.page}/${p.pageSize}/${p.rowCount}`), rc: window.__pg1.log.rowsChanges.length, root: document.querySelector('.ssg-root').className.includes('loading'), busy: document.querySelector('[role="grid"]').getAttribute('aria-busy'), editor: !!document.querySelector('.ssg-cell-editor, [class*="editor"] input, textarea'), bar: document.querySelector('.ssg-bar-container .ssg-bar-group')?.textContent, sort: JSON.stringify(window.__pg1.grid.current.getState().sort) }));
(async () => {
  const { browser, page, logs } = await open();
  await page.goto('http://localhost:5681/');
  await waitLoaded(page);
  await page.click('.ssg-pager--bar button[aria-label="ページ 3"]');
  await page.waitForTimeout(300);
  console.log('p3', JSON.stringify(await pageInfo(page)));
  // 再読み込み
  await page.getByRole('button', { name: '再読み込み' }).click();
  await page.waitForTimeout(250);
  await page.screenshot({ path: SHOTS + '04-reloading.png' });
  console.log('reloading', JSON.stringify(await S(page)));
  // a) 編集を試みる: 顧客セルをクリックして打つ
  const b = await cellBox(page, 'JO-00105', 'customer');
  await page.mouse.click(b.x, b.y);
  await page.keyboard.type('テスト');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  console.log('a) edit attempt', JSON.stringify(await S(page)));
  // ダブルクリック
  await page.mouse.dblclick(b.x, b.y);
  await page.waitForTimeout(100);
  console.log('a2) dblclick editor?', JSON.stringify(await S(page)));
  await page.keyboard.press('Escape');
  // F2
  await page.mouse.click(b.x, b.y);
  await page.keyboard.press('F2');
  await page.waitForTimeout(100);
  console.log('a3) F2 editor?', JSON.stringify(await S(page)));
  await page.keyboard.press('Escape');
  // Delete
  await page.mouse.click(b.x, b.y);
  await page.keyboard.press('Delete');
  await page.waitForTimeout(100);
  console.log('a4) Delete', JSON.stringify(await S(page)));
  // b) ページを替える
  await page.click('.ssg-pager--bar .ssg-pager-button--next');
  await page.waitForTimeout(200);
  console.log('b) next during loading', JSON.stringify(await pageInfo(page)), JSON.stringify(await S(page)));
  await waitLoaded(page);
  console.log('after reload', JSON.stringify(await pageInfo(page)), JSON.stringify(await S(page)));
  // c) 取り直しの途中で並べ替え
  await page.getByRole('button', { name: '再読み込み' }).click();
  await page.waitForTimeout(200);
  const hdr = await page.evaluate(() => { const h = [...document.querySelectorAll('[role="columnheader"]')].find((e) => e.textContent.includes('数量')); const r = h.getBoundingClientRect(); return { x: r.x + 20, y: r.y + r.height / 2 }; });
  await page.keyboard.down('Shift');
  await page.mouse.click(hdr.x, hdr.y);
  await page.keyboard.up('Shift');
  await page.waitForTimeout(300);
  console.log('c) sort during loading', JSON.stringify(await pageInfo(page)), JSON.stringify(await S(page)));
  await waitLoaded(page);
  console.log('after reload2', JSON.stringify(await pageInfo(page)), JSON.stringify(await S(page)));
  // d) 件数が減る: 80 ページへ行って、サーバーで 1000 件に減らし再読み込み
  await page.evaluate(() => window.__pg1.grid.current.applyState({ sort: [] }));
  await page.evaluate(() => window.__pg1.grid.current.setPage(79));
  await page.waitForTimeout(300);
  console.log('d0) page80', JSON.stringify(await pageInfo(page)));
  await page.evaluate(() => window.__pg1.deleteOnServer(1000));
  await page.getByRole('button', { name: '再読み込み' }).click();
  await waitLoaded(page);
  await page.waitForTimeout(300);
  console.log('d) after shrink', JSON.stringify(await pageInfo(page)), JSON.stringify(await S(page)));
  await page.screenshot({ path: SHOTS + '05-after-shrink.png' });
  console.log(logs.filter((l) => !l.includes('[vite]') && !l.includes('DevTools')).join('\n'));
  await browser.close();
})();
